#!/usr/bin/env python3
"""
直接从 PRTS.wiki (torappu.prts.wiki / media.prts.wiki) 同步《明日方舟》与「卫戍协议·规程」结构化 JSON 数据库。

输出目录：src/data/db/
  - metadata.json    同步版本元信息、PRTS 数据版本、来源哈希校验、各表统计
  - covenants.json   全部盟约规则（门槛/整备区生效/独行上限/绝技精锐/调和加成/数值参数/模式池）
  - characters.json  全量明日方舟干员基础数据（职业/稀有度/站位/攻击范围/各精英阶段面板）
  - operators.json   本期卫戍协议参战干员（仅当期 act3autochess 常规与隐藏策略棋子，关联 charId 与局内面板）
  - equipment.json     卫戍协议全部装备（含转职激活器、转职盟约、合成配方）
  - enemies.json       卫戍协议可能出现的全部敌人（普通/精英/特训/赏金/领袖 Boss 血量与面板抗性）
  - bounties.json      卫戍协议全部赏金敌人与悬赏/特训卡明细（含资金奖励、波次持续、敌方全属性）
  - statusEffects.json 异常状态与减益图鉴（PRTS 官方词条 + 卫戍协同盟约/装备/干员 + 敌人免疫统计）
  - maps.json          卫戍协议战场地图网格、路线与 PRTS 模式开放信息

本地图标资产目录：public/assets/
  - covenants/  operators/  equipment/  enemies/
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import json
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DB_DIR = ROOT / "src" / "data" / "db"
LEGACY_JSON = ROOT / "src" / "data" / "gameData.json"
PUBLIC_ASSETS = ROOT / "public" / "assets"
COV_DIR = PUBLIC_ASSETS / "covenants"
OP_DIR = PUBLIC_ASSETS / "operators"
EQ_DIR = PUBLIC_ASSETS / "equipment"
ENEMY_DIR = PUBLIC_ASSETS / "enemies"

TORAPPU = "https://torappu.prts.wiki"
MEDIA = "https://media.prts.wiki"
HEADERS = {"User-Agent": "ArknightsStrongholdPlannerPRTS/2.0"}

PROFESSION_ZH = {
    "PIONEER": "先锋",
    "WARRIOR": "近卫",
    "TANK": "重装",
    "SNIPER": "狙击",
    "CASTER": "术师",
    "MEDIC": "医疗",
    "SUPPORT": "辅助",
    "SPECIAL": "特种",
}

RARITY_MAP = {
    "TIER_1": 1,
    "TIER_2": 2,
    "TIER_3": 3,
    "TIER_4": 4,
    "TIER_5": 5,
    "TIER_6": 6,
}

EVOLVE_PHASE_IDX = {
    "PHASE_0": 0,
    "PHASE_1": 1,
    "PHASE_2": 2,
}

# 当期策略限定商店/隐藏棋子获取途径说明（对应 PRTS 策略报告）
HIDDEN_SHOP_OBTAIN = {
    "char_616_pithst": "策略「优等生」或特定策略刷新获得",
    "char_618_acrbot": "策略「暴躁铁皮」第 1 回合获得",
}

# PRTS 装备名 -> MediaWiki 图标文件名覆写（当 Wiki 图标名与实装名称有差异时）
EQUIP_WIKI_NAME_MAP = {
    "盟约之币": "幸运硬币",
    "奥术法阵": "口袋法阵",
    "骑士储蓄罐": "竞技投币机",
}

RICH_TAG_RE = re.compile(r"<[@$][^>]+>|</>")


def clean_rich_text(text: str | None) -> str:
    if not text:
        return ""
    cleaned = RICH_TAG_RE.sub("", text)
    return cleaned.replace("\\n", "\n").strip()


def fetch_url(url: str, retries: int = 4, timeout: int = 30) -> tuple[bytes, dict[str, str]]:
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = resp.read()
                meta = {
                    "lastModified": resp.headers.get("Last-Modified", ""),
                    "etag": resp.headers.get("ETag", ""),
                }
                return data, meta
        except Exception as err:
            last_err = err
            time.sleep(0.5 * (attempt + 1))
    raise RuntimeError(f"请求失败 {url}: {last_err}")


def fetch_json_tracked(url: str, sources: list[dict[str, Any]]) -> Any:
    print(f"  拉取: {url}")
    raw, meta = fetch_url(url)
    sources.append({
        "url": url,
        "lastModified": meta["lastModified"],
        "etag": meta["etag"],
        "sha256": hashlib.sha256(raw).hexdigest(),
    })
    return json.loads(raw.decode("utf-8"))


def try_download_file(url: str, dest: Path) -> bool:
    if dest.exists() and dest.stat().st_size > 0:
        return True
    try:
        raw, _ = fetch_url(url, retries=2, timeout=15)
        if raw:
            dest.write_bytes(raw)
            return True
    except Exception:
        return False
    return False


def prts_media_url(filename: str) -> str:
    safe_name = filename.replace(" ", "_")
    digest = hashlib.md5(safe_name.encode("utf-8")).hexdigest()
    quoted = urllib.parse.quote(safe_name)
    return f"{MEDIA}/{digest[0]}/{digest[:2]}/{quoted}"


def load_legacy_cache() -> tuple[dict[str, str], dict[str, str], dict[str, list[dict[str, str]]], list[dict[str, Any]]]:
    """读取已有本地图标路径与地图网格（作为静态资产缓存复用）。"""
    op_icons: dict[str, str] = {}
    eq_icons: dict[str, str] = {}
    cov_effects_fallback: dict[str, list[dict[str, str]]] = {}
    maps_cache: list[dict[str, Any]] = []

    if LEGACY_JSON.exists():
        legacy = json.loads(LEGACY_JSON.read_text(encoding="utf-8"))
        for op in legacy.get("operators", []):
            if op.get("icon"):
                op_icons[op["name"]] = op["icon"]
        for eq in legacy.get("equipment", []):
            if eq.get("icon"):
                eq_icons[eq["name"]] = eq["icon"]
        for cov in legacy.get("covenants", []):
            if cov.get("effects"):
                cov_effects_fallback[cov["name"]] = cov["effects"]
        maps_cache = legacy.get("maps", [])

    cov_db = DB_DIR / "covenants.json"
    if not cov_effects_fallback and cov_db.exists():
        for cov in json.loads(cov_db.read_text(encoding="utf-8")).get("covenants", []):
            if cov.get("effects"):
                cov_effects_fallback[cov["name"]] = cov["effects"]

    ops_db = DB_DIR / "operators.json"
    if not op_icons and ops_db.exists():
        for op in json.loads(ops_db.read_text(encoding="utf-8")).get("operators", []):
            if op.get("icon"):
                op_icons[op["name"]] = op["icon"]

    eq_db = DB_DIR / "equipment.json"
    if not eq_icons and eq_db.exists():
        for eq in json.loads(eq_db.read_text(encoding="utf-8")).get("equipment", []):
            if eq.get("icon"):
                eq_icons[eq["name"]] = eq["icon"]

    maps_db = DB_DIR / "maps.json"
    if not maps_cache and maps_db.exists():
        maps_cache = json.loads(maps_db.read_text(encoding="utf-8")).get("maps", [])

    return op_icons, eq_icons, cov_effects_fallback, maps_cache


def interpolate_phase_stats(phases: list[dict[str, Any]], phase_idx: int, level: int) -> dict[str, Any]:
    if not phases:
        return {}
    p = phases[min(max(phase_idx, 0), len(phases) - 1)]
    kfs = p.get("attributesKeyFrames") or []
    if not kfs:
        return {}
    if len(kfs) == 1 or level <= kfs[0]["level"]:
        return extract_char_stats(kfs[0]["data"])
    if level >= kfs[-1]["level"]:
        return extract_char_stats(kfs[-1]["data"])

    lo, hi = kfs[0], kfs[-1]
    ratio = (level - lo["level"]) / max(1, hi["level"] - lo["level"])
    d0, d1 = lo["data"], hi["data"]
    out = extract_char_stats(d0)
    for field in ("maxHp", "atk", "def", "magicResistance"):
        v0 = float(d0.get(field, 0))
        v1 = float(d1.get(field, 0))
        val = v0 + (v1 - v0) * ratio
        out[field] = round(val, 1) if field == "magicResistance" else round(val)
    return out


def extract_char_stats(d: dict[str, Any]) -> dict[str, Any]:
    return {
        "maxHp": int(round(d.get("maxHp", 0))),
        "atk": int(round(d.get("atk", 0))),
        "def": int(round(d.get("def", 0))),
        "magicResistance": round(float(d.get("magicResistance", 0.0)), 1),
        "cost": int(d.get("cost", 0)),
        "blockCnt": int(d.get("blockCnt", 0)),
        "attackSpeed": round(float(d.get("attackSpeed", 100.0)), 1),
        "baseAttackTime": round(float(d.get("baseAttackTime", 1.0)), 3),
        "respawnTime": int(d.get("respawnTime", 70)),
    }


def parse_characters(char_table: dict[str, Any], range_table: dict[str, Any]) -> dict[str, dict[str, Any]]:
    characters: dict[str, dict[str, Any]] = {}
    for char_id, c in char_table.items():
        if not char_id.startswith("char_"):
            continue
        prof = c.get("profession", "")
        if prof not in PROFESSION_ZH:
            continue

        phases = c.get("phases") or []
        max_phase = phases[-1] if phases else {}
        range_id = max_phase.get("rangeId") or ""
        range_grids = (range_table.get(range_id) or {}).get("grids") or []
        max_kfs = max_phase.get("attributesKeyFrames") or []
        base_stats = extract_char_stats(max_kfs[-1]["data"]) if max_kfs else {}

        phase_stats = []
        for idx, ph in enumerate(phases):
            kfs = ph.get("attributesKeyFrames") or []
            if not kfs:
                continue
            phase_stats.append({
                "phase": idx,
                "minLevel": kfs[0]["level"],
                "maxLevel": kfs[-1]["level"],
                "minStats": extract_char_stats(kfs[0]["data"]),
                "maxStats": extract_char_stats(kfs[-1]["data"]),
            })

        characters[char_id] = {
            "charId": char_id,
            "name": c.get("name", char_id),
            "appellation": c.get("appellation") or "",
            "rarity": RARITY_MAP.get(c.get("rarity", "TIER_1"), 1),
            "profession": prof,
            "professionZh": PROFESSION_ZH[prof],
            "subProfessionId": c.get("subProfessionId") or "",
            "position": c.get("position") or "MELEE",
            "tagList": list(c.get("tagList") or []),
            "nationId": c.get("nationId") or "",
            "groupId": c.get("groupId") or "",
            "teamId": c.get("teamId") or "",
            "isObtainable": not bool(c.get("isNotObtainable", False)),
            "rangeId": range_id,
            "rangeGrids": range_grids,
            "baseStats": base_stats,
            "phaseStats": phase_stats,
            "skills": [s.get("skillId") for s in (c.get("skills") or []) if s.get("skillId")],
        }
    return dict(sorted(characters.items(), key=lambda kv: (-kv[1]["rarity"], kv[1]["name"])))


def parse_bond_effects_from_prts(
    bond_id: str,
    bond_data: dict[str, Any],
    effect_buffs: dict[str, Any],
    fallback_effects: dict[str, list[dict[str, str]]],
) -> tuple[list[dict[str, str]], list[dict[str, Any]]]:
    name = bond_data["name"]
    desc_raw = clean_rich_text(bond_data.get("desc", ""))
    prts_effects: list[dict[str, str]] = []
    for line in desc_raw.splitlines():
        line = line.strip()
        if not line:
            continue
        m = re.match(r"^<([^>]+)>(.+)$", line)
        if m:
            prts_effects.append({"condition": m.group(1), "text": m.group(2).strip()})
        else:
            prts_effects.append({"condition": "", "text": line})

    effect_id = bond_data.get("effectId") or ""
    blackboard_params: list[dict[str, Any]] = []
    for entry in effect_buffs.get(effect_id) or []:
        for bb in entry.get("blackboard") or []:
            key = bb.get("key")
            if key and key != "key" and bb.get("valueStr") is None:
                blackboard_params.append({"key": key, "value": bb.get("value")})

    # 若社区公式化说明存在且 PRTS 仍是对应盟约，可结合使用（优先保持公式直观性，PRTS 原文始终保留为 officialDesc）
    effects = fallback_effects.get(name) or prts_effects
    return effects, blackboard_params


def resolve_enemy_attr(attr_block: dict[str, Any], base: dict[str, Any] | None = None) -> dict[str, Any]:
    """合并 enemy_database.json 中按 m_defined 覆盖的敌人字段。"""
    merged = dict(base) if base else {}
    for k, wrapper in attr_block.items():
        if isinstance(wrapper, dict) and "m_defined" in wrapper:
            if wrapper["m_defined"] or k not in merged:
                merged[k] = wrapper.get("m_value")
        else:
            merged[k] = wrapper
    return merged


# 核心异常状态与卫戍协同定义（官方描述从 PRTS gamedata_const.json termDescriptionDict 动态拉取）
STATUS_EFFECT_DEFS: list[dict[str, Any]] = [
    {
        "id": "stun",
        "termKey": "ba.stun",
        "name": "晕眩",
        "aliases": ["眩晕"],
        "category": "hard_control",
        "categoryLabel": "强控异常",
        "affectedByResist": True,
        "affectedByExpeller": True,
        "immunityField": "stun",
        "synergyCovenants": [
            {"covenantName": "叙拉古", "tierLabel": "6 叙拉古", "reason": "攻击有 30% 概率随机附加异常状态，多种异常同时存在时每秒造成真实伤害"},
            {"covenantName": "维多利亚", "tierLabel": "6 维多利亚", "reason": "多装备位可触发额外攻击力倍率，携带突袭手雷/驱逐者套装收益极高"},
        ],
        "synergyEquipment": [
            {"equipmentName": "驱逐者警棍", "role": "增伤", "reason": "对受晕眩、冻结、恐惧等异常影响的敌人伤害 +30%"},
            {"equipmentName": "驱逐者瓦斯", "role": "延长", "reason": "攻击范围内敌人受晕眩、冻结、恐惧等异常时间 +100%"},
            {"equipmentName": "驱逐者防暴装备", "role": "合成进阶", "reason": "警棍+瓦斯合成：异常持续 +100% 且伤害 +30%，技能期 50% 概率传染异常"},
            {"equipmentName": "突袭手雷", "role": "施加", "reason": "每次部署后 10 秒（精锐 15 秒）内攻击使目标晕眩 2 秒"},
            {"equipmentName": "不退者之盾", "role": "反制免疫", "reason": "携带者免疫晕眩、冻结等特殊状态"},
            {"equipmentName": "不退者卫护系统", "role": "反制免疫", "reason": "免疫晕眩、冻结，且开技能对周围产生 3 秒诱导"},
        ],
        "synergyOperators": [
            {"operatorName": "佩佩", "reason": "周围八格有敌方或干员进入晕眩/沉睡时，为自身及身后一格干员叠加盟约层数"},
        ],
    },
    {
        "id": "frozen",
        "termKey": "ba.frozen",
        "name": "冻结",
        "aliases": ["冰冻"],
        "category": "hard_control",
        "categoryLabel": "强控异常",
        "affectedByResist": True,
        "affectedByExpeller": True,
        "immunityField": "frozen",
        "synergyCovenants": [
            {"covenantName": "谢拉格", "tierLabel": "3 / 6 谢拉格", "reason": "对寒冷/冻结敌人造成额外伤害提升；6 谢拉格雪山巨人攻击冻结目标触发高额法术爆发"},
            {"covenantName": "叙拉古", "tierLabel": "6 叙拉古", "reason": "概率随机附加异常状态，配合冻结快速凑齐 2 种以上异常触发每秒真伤"},
        ],
        "synergyEquipment": [
            {"equipmentName": "谢拉格不融冰", "role": "施加", "reason": "造成伤害有 12% 概率施加 1.5 秒寒冷，连续触发可转为冻结"},
            {"equipmentName": "驱逐者警棍", "role": "增伤", "reason": "对受冻结等异常影响的敌人伤害 +30%"},
            {"equipmentName": "驱逐者瓦斯", "role": "延长", "reason": "攻击范围内敌人受冻结等异常时间 +100%"},
            {"equipmentName": "驱逐者防暴装备", "role": "合成进阶", "reason": "冻结时间翻倍、增伤 30%，技能期间施加异常 50% 概率传染附近敌人"},
            {"equipmentName": "不退者之盾", "role": "反制免疫", "reason": "携带者免疫晕眩、冻结等特殊状态"},
            {"equipmentName": "不退者卫护系统", "role": "反制免疫", "reason": "免疫晕眩与冻结，抵御高难环境冰冻干扰"},
        ],
        "synergyOperators": [
            {"operatorName": "初雪", "reason": "攻击范围内每有 1 名敌人进入冻结，使已激活的【谢拉格】层数 +1"},
            {"operatorName": "圣聆初雪", "reason": "攻击范围内每有 1 名敌人陷入冻结，回复 1 点技力并叠加【谢拉格】层数"},
            {"operatorName": "角峰", "reason": "对每名敌人首次造成伤害时附加寒冷，是廉价起手冻结触发器"},
        ],
    },
    {
        "id": "cold",
        "termKey": "ba.cold",
        "name": "寒冷",
        "aliases": ["低温"],
        "category": "hard_control",
        "categoryLabel": "强控异常",
        "affectedByResist": True,
        "affectedByExpeller": True,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "谢拉格", "tierLabel": "3 / 6 谢拉格", "reason": "对寒冷和冻结敌人伤害额外提升至 (135+1×层数)%"},
            {"covenantName": "叙拉古", "tierLabel": "6 叙拉古", "reason": "寒冷作为异常状态可计入 6 叙拉古多异常真伤条件"},
        ],
        "synergyEquipment": [
            {"equipmentName": "谢拉格不融冰", "role": "施加", "reason": "12% 概率施加 1.5 秒寒冷（也可配合变形同构体转为谢拉格成员）"},
            {"equipmentName": "驱逐者瓦斯", "role": "延长", "reason": "延长异常持续时间，更容易在寒冷窗口期内二次叠加转为冻结"},
            {"equipmentName": "驱逐者防暴装备", "role": "合成进阶", "reason": "延长持续时间并有概率把施加的寒冷传染给附近敌人"},
        ],
        "synergyOperators": [
            {"operatorName": "角峰", "reason": "首次造成伤害稳定附加 2 秒（精锐 4 秒）寒冷，辅助谢拉格体系触发冻结"},
        ],
    },
    {
        "id": "fear",
        "termKey": "ba.fear",
        "name": "恐惧",
        "aliases": ["四散逃跑"],
        "category": "hard_control",
        "categoryLabel": "强控异常",
        "affectedByResist": True,
        "affectedByExpeller": True,
        "immunityField": "feared",
        "synergyCovenants": [
            {"covenantName": "叙拉古", "tierLabel": "6 叙拉古", "reason": "随机附加异常状态池与多异常真伤联动，且使驱逐者套件收益最大化"},
            {"covenantName": "迅捷", "tierLabel": "2 迅捷", "reason": "妮芙所属附加盟约：攻击范围内敌人陷入恐惧可高速叠加【迅捷】层数"},
        ],
        "synergyEquipment": [
            {"equipmentName": "驱逐者警棍", "role": "增伤", "reason": "对处于恐惧状态的敌人造成伤害 +30%"},
            {"equipmentName": "驱逐者瓦斯", "role": "延长", "reason": "恐惧持续时间提高 100%，大幅拉长敌人折返逃跑时间"},
            {"equipmentName": "驱逐者防暴装备", "role": "合成进阶", "reason": "恐惧翻倍 + 30% 增伤，技能期有 50% 概率传染恐惧"},
        ],
        "synergyOperators": [
            {"operatorName": "妮芙", "reason": "攻击范围内每有 1 名敌人陷入恐惧，使已激活的【迅捷】层数 +4（精锐 +8）"},
        ],
    },
    {
        "id": "tremble",
        "termKey": "ba.tremble",
        "name": "战栗",
        "aliases": ["缴械"],
        "category": "hard_control",
        "categoryLabel": "强控异常",
        "affectedByResist": True,
        "affectedByExpeller": True,
        "immunityField": "disarmedCombat",
        "synergyCovenants": [
            {"covenantName": "维多利亚", "tierLabel": "6 维多利亚", "reason": "战栗维式重锤属于维多利亚转职装备，重装/近卫佩戴兼顾控制与高额攻击倍率"},
            {"covenantName": "叙拉古", "tierLabel": "6 叙拉古", "reason": "可作为异常状态参与驱逐者增伤与多异常每秒真伤结算"},
        ],
        "synergyEquipment": [
            {"equipmentName": "战栗维式重锤", "role": "施加", "reason": "攻击力 +20%（精锐 +35%）；地面干员攻击有 10% 概率使目标战栗 2 秒"},
            {"equipmentName": "驱逐者警棍", "role": "增伤", "reason": "对受异常影响的敌人伤害 +30%"},
            {"equipmentName": "驱逐者防暴装备", "role": "合成进阶", "reason": "延长战栗时间 + 增伤，并在技能期扩散异常"},
        ],
        "synergyOperators": [],
    },
    {
        "id": "palsy",
        "termKey": "ba.palsy",
        "name": "麻痹",
        "aliases": ["打断普攻"],
        "category": "hard_control",
        "categoryLabel": "强控异常",
        "affectedByResist": True,
        "affectedByExpeller": True,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "维多利亚", "tierLabel": "6 维多利亚", "reason": "电流维式重锤属于维多利亚转职装备，可稳定提供穿甲与叠层倍率"},
            {"covenantName": "炎", "tierLabel": "6 炎", "reason": "随机触发神经损伤爆发时会直接为目标叠加 3 层麻痹"},
        ],
        "synergyEquipment": [
            {"equipmentName": "电流维式重锤", "role": "施加+穿甲", "reason": "攻击有 5% 概率施加 1 层麻痹，且攻击麻痹敌人时无视 30% 防御与法抗"},
            {"equipmentName": "驱逐者警棍", "role": "增伤", "reason": "配合麻痹打断敌方重击，同时享受异常增伤"},
        ],
        "synergyOperators": [
            {"operatorName": "盟约·辅助干员", "reason": "策略「优等生」可造成神经损伤，爆发后自动赋予敌人 3 层麻痹"},
        ],
    },
    {
        "id": "sleep",
        "termKey": "ba.sleep",
        "name": "沉睡",
        "aliases": ["睡眠"],
        "category": "hard_control",
        "categoryLabel": "强控异常",
        "affectedByResist": True,
        "affectedByExpeller": True,
        "immunityField": "sleep",
        "synergyCovenants": [
            {"covenantName": "叙拉古", "tierLabel": "6 叙拉古", "reason": "概率附加异常与多异常真伤，配合沉睡拖延波次节奏"},
        ],
        "synergyEquipment": [
            {"equipmentName": "驱逐者瓦斯", "role": "延长", "reason": "延长异常持续时间，为高费核心技力回转争取双倍窗口"},
            {"equipmentName": "驱逐者防暴装备", "role": "合成进阶", "reason": "技能期施加异常概率传染，扩大控场范围"},
        ],
        "synergyOperators": [
            {"operatorName": "佩佩", "reason": "周围八格有敌方或干员进入沉睡或晕眩时，为自身及身后干员叠加盟约层数"},
        ],
    },
    {
        "id": "attract",
        "termKey": "ba.attract",
        "name": "诱导",
        "aliases": ["拉拽吸引"],
        "category": "hard_control",
        "categoryLabel": "强控异常",
        "affectedByResist": True,
        "affectedByExpeller": True,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "坚守", "tierLabel": "3 坚守", "reason": "重装干员佩戴不退者卫护系统开启技能触发诱导，聚怪后同步触发 40% 脆弱反伤"},
        ],
        "synergyEquipment": [
            {"equipmentName": "不退者卫护系统", "role": "施加", "reason": "开启技能时对自身周围范围内敌人产生一次诱导，持续 3 秒"},
            {"equipmentName": "驱逐者防暴装备", "role": "延长+增伤", "reason": "异常持续时间翻倍且提高集火伤害"},
        ],
        "synergyOperators": [],
    },
    {
        "id": "levitate",
        "termKey": "ba.levitate",
        "name": "浮空",
        "aliases": ["滞空"],
        "category": "hard_control",
        "categoryLabel": "强控异常",
        "affectedByResist": True,
        "affectedByExpeller": True,
        "immunityField": "levitate",
        "synergyCovenants": [
            {"covenantName": "精准", "tierLabel": "3 精准", "reason": "敌人浮空变为空中单位后，全部远程干员享受 3 精准的 30% 双抗无视集火击落"},
            {"covenantName": "叙拉古", "tierLabel": "6 叙拉古", "reason": "可作为异常状态配合其他控场触发持续真伤"},
        ],
        "synergyEquipment": [
            {"equipmentName": "驱逐者警棍", "role": "增伤", "reason": "对处于异常状态的浮空目标提升 30% 伤害"},
            {"equipmentName": "驱逐者瓦斯", "role": "延长", "reason": "延长浮空滞空控制时间"},
        ],
        "synergyOperators": [],
    },
    {
        "id": "root",
        "termKey": "ba.root",
        "name": "束缚",
        "aliases": ["定身"],
        "category": "movement",
        "categoryLabel": "行动限制",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "萨尔贡", "tierLabel": "6 萨尔贡", "reason": "每次开启技能造出流沙地面，每 5 秒对流沙上敌人造成法术伤害并束缚 1 秒"},
        ],
        "synergyEquipment": [
            {"equipmentName": "萨尔贡浓茶", "role": "转职赋能", "reason": "搭配变形同构体可将强力控制/输出干员转为萨尔贡成员，触发流沙束缚"},
        ],
        "synergyOperators": [],
    },
    {
        "id": "slowdown",
        "termKey": "ba.slowdown",
        "name": "迟钝",
        "aliases": ["双速降低"],
        "category": "movement",
        "categoryLabel": "行动限制",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "萨尔贡", "tierLabel": "6 萨尔贡", "reason": "流沙地面降低敌人移动与攻击速度，技能期间迟钝效果翻倍并附带每秒法伤；同时降低异常状态恢复速度"},
        ],
        "synergyEquipment": [
            {"equipmentName": "萨尔贡浓茶", "role": "转职赋能", "reason": "搭配变形同构体补充 6 萨尔贡人数以启用流沙迟钝与束缚"},
        ],
        "synergyOperators": [],
    },
    {
        "id": "sluggish",
        "termKey": "ba.sluggish",
        "name": "停顿",
        "aliases": ["减速"],
        "category": "movement",
        "categoryLabel": "行动限制",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "伊比利亚", "tierLabel": "6 伊比利亚", "reason": "造成伤害时附带双倍持续法术伤害，并直接降低目标移动速度"},
            {"covenantName": "萨尔贡", "tierLabel": "6 萨尔贡", "reason": "与流沙迟钝、束缚叠加以最大化延长敌人走完防线所需时间"},
        ],
        "synergyEquipment": [
            {"equipmentName": "伊比利亚骨刺刀", "role": "转职赋能", "reason": "搭配变形同构体凑齐 6 伊比利亚以激活群体减速与持续法伤"},
        ],
        "synergyOperators": [],
    },
    {
        "id": "groundbind",
        "termKey": "ba.groundbind",
        "name": "缚地",
        "aliases": ["击落近地悬浮"],
        "category": "movement",
        "categoryLabel": "行动限制",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "坚守", "tierLabel": "3 坚守", "reason": "缚地将近地悬浮敌人拽回地面后可被近战重装正常阻挡，并触发坚守反伤与脆弱"},
        ],
        "synergyEquipment": [],
        "synergyOperators": [],
    },
    {
        "id": "weightless",
        "termKey": "ba.weightless",
        "name": "失重",
        "aliases": ["减重"],
        "category": "movement",
        "categoryLabel": "行动限制",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "阿戈尔", "tierLabel": "3 / 6 阿戈尔", "reason": "歌蕾蒂娅等特种干员拉拽配合失重降低敌方重量等级，大幅强化位移与聚怪效率"},
        ],
        "synergyEquipment": [],
        "synergyOperators": [],
    },
    {
        "id": "fragile",
        "termKey": "ba.fragile",
        "name": "脆弱",
        "aliases": ["全伤害加深"],
        "category": "debuff_counter",
        "categoryLabel": "减益与反制",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "坚守", "tierLabel": "3 坚守", "reason": "坚守干员受到伤害时，对伤害来源施加持续 5 秒的 40% 脆弱效果（全队物理/法术/真伤均可享增伤）"},
        ],
        "synergyEquipment": [
            {"equipmentName": "坚守盾牌", "role": "转职赋能", "reason": "搭配变形同构体可让前排获得【坚守】身份，更容易凑出 3 坚守全场挂脆弱"},
        ],
        "synergyOperators": [],
    },
    {
        "id": "weaken",
        "termKey": "ba.weaken",
        "name": "虚弱",
        "aliases": ["降攻"],
        "category": "debuff_counter",
        "categoryLabel": "减益与反制",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "炎", "tierLabel": "6 炎", "reason": "随机元素损伤可能触发凋亡损伤爆发，令敌方附带 50% 虚弱大幅削弱 Boss 输出"},
            {"covenantName": "坚守", "tierLabel": "3 坚守", "reason": "配合伤害分摊与虚弱降攻极大幅度提高高难生存容错"},
        ],
        "synergyEquipment": [
            {"equipmentName": "瓶装烈性反应", "role": "爆发增伤", "reason": "对处于元素爆发（含凋亡虚弱期间）的敌人额外造成 30%/50% 伤害"},
        ],
        "synergyOperators": [
            {"operatorName": "盟约·辅助干员", "reason": "策略「优等生」可施加凋亡损伤，爆发直接触发 50% 虚弱"},
        ],
    },
    {
        "id": "invisible",
        "termKey": "ba.invisible",
        "name": "隐匿 / 反隐",
        "aliases": ["隐身", "反隐匿"],
        "category": "debuff_counter",
        "categoryLabel": "减益与反制",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "奥术", "tierLabel": "3 奥术", "reason": "【奥术】干员攻击范围内的敌人隐匿效果直接失效，是卫戍最稳定的全队反隐手段"},
        ],
        "synergyEquipment": [
            {"equipmentName": "奥术法阵", "role": "转职赋能", "reason": "搭配变形同构体凑齐 3 奥术，彻底解决高难隐匿怪漏怪问题"},
            {"equipmentName": "伪装服", "role": "我方获益", "reason": "使携带的脆弱高台干员首次受击后获得 15 秒（精锐 25 秒）隐匿保命"},
        ],
        "synergyOperators": [],
    },
    {
        "id": "silence",
        "termKey": "ba.silence",
        "fallbackDesc": "使目标的特殊能力（如被动天赋、亡语自爆、异常光环等）暂时失效（对免疫沉默的敌人无效）。",
        "name": "沉默",
        "aliases": ["封锁特殊能力"],
        "category": "debuff_counter",
        "categoryLabel": "减益与反制",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "silence",
        "synergyCovenants": [
            {"covenantName": "精准", "tierLabel": "3 精准", "reason": "拉普兰德等沉默干员配合远程破甲体系在安全距离先手封锁自爆/棘手怪机制"},
        ],
        "synergyEquipment": [],
        "synergyOperators": [],
    },
    {
        "id": "burning",
        "termKey": "ba.dt.burning2",
        "name": "灼燃损伤（元素爆发）",
        "aliases": ["灼燃", "减法抗"],
        "category": "elemental",
        "categoryLabel": "元素损伤爆发",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "炎", "tierLabel": "6 炎", "reason": "战斗开始时【炎】干员每次攻击造成攻击力 6% 随机元素损伤，并提升全场元素损伤恢复速度"},
            {"covenantName": "奥术", "tierLabel": "3 奥术", "reason": "灼燃爆发减 20 法抗配合 3 奥术叠加减抗，大幅放大法术输出"},
        ],
        "synergyEquipment": [
            {"equipmentName": "灼燃维式重锤", "role": "施加", "reason": "法术伤害附带 10%（精锐 20%）灼燃损伤"},
            {"equipmentName": "瓶装烈性反应", "role": "爆发增伤", "reason": "对处于元素爆发状态的敌人额外增加 30%（精锐 50%）伤害"},
            {"equipmentName": "炎国短刀", "role": "转职赋能", "reason": "搭配变形同构体快速凑齐 6 炎开启全场元素爆发"},
        ],
        "synergyOperators": [
            {"operatorName": "余", "reason": "周围八格敌人触发元素损伤爆发时叠加自身已激活盟约层数"},
            {"operatorName": "烛煌", "reason": "攻击范围内敌人触发元素损伤爆发时叠加【炎】【维多利亚】层数"},
            {"operatorName": "盟约·辅助干员", "reason": "策略「优等生」可施加神经、灼燃、凋亡三种元素损伤"},
        ],
    },
    {
        "id": "neural",
        "termKey": "ba.dt.neural2",
        "name": "神经损伤（元素爆发）",
        "aliases": ["神经", "麻痹爆发"],
        "category": "elemental",
        "categoryLabel": "元素损伤爆发",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "炎", "tierLabel": "6 炎", "reason": "随机元素损伤触发神经爆发可瞬间打出 6000 元素伤害并附加 3 层麻痹"},
        ],
        "synergyEquipment": [
            {"equipmentName": "瓶装烈性反应", "role": "爆发增伤", "reason": "元素爆发期间伤害额外 +30%/50%"},
            {"equipmentName": "电流维式重锤", "role": "联动麻痹", "reason": "神经爆发自带 3 层麻痹，可直接触发电流重锤 30% 无视双抗"},
        ],
        "synergyOperators": [
            {"operatorName": "余", "reason": "周围八格触发元素爆发即可叠层"},
            {"operatorName": "烛煌", "reason": "攻击范围内触发元素爆发叠加【炎】【维多利亚】层数"},
            {"operatorName": "盟约·辅助干员", "reason": "可稳定叠加神经损伤触发爆发"},
        ],
    },
    {
        "id": "apoptosis",
        "termKey": "ba.dt.apoptosis2",
        "name": "凋亡损伤（元素爆发）",
        "aliases": ["凋亡", "50%虚弱"],
        "category": "elemental",
        "categoryLabel": "元素损伤爆发",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "炎", "tierLabel": "6 炎", "reason": "随机元素损伤触发凋亡爆发，15 秒持续高额元素伤 + 50% 虚弱减攻"},
        ],
        "synergyEquipment": [
            {"equipmentName": "瓶装烈性反应", "role": "爆发增伤", "reason": "凋亡爆发窗口长达 15 秒，可长时间吃满 30%/50% 爆发增伤"},
        ],
        "synergyOperators": [
            {"operatorName": "余", "reason": "周围八格敌人触发元素爆发时叠层"},
            {"operatorName": "烛煌", "reason": "攻击范围内敌人触发元素爆发时叠层"},
            {"operatorName": "盟约·辅助干员", "reason": "策略「优等生」自带神经/灼燃/凋亡损伤"},
        ],
    },
    {
        "id": "erosion",
        "termKey": "ba.dt.erosion2",
        "name": "侵蚀损伤（元素爆发）",
        "aliases": ["侵蚀", "永久破甲"],
        "category": "elemental",
        "categoryLabel": "元素损伤爆发",
        "affectedByResist": False,
        "affectedByExpeller": False,
        "immunityField": "",
        "synergyCovenants": [
            {"covenantName": "炎", "tierLabel": "6 炎", "reason": "随机元素损伤触发侵蚀爆发，可对高甲 Boss 永久叠加削减 120 防御力"},
            {"covenantName": "阿戈尔", "tierLabel": "3 / 6 阿戈尔", "reason": "克莱门莎根据阿戈尔层数大幅加快全场敌人侵蚀损伤冷却恢复速度"},
        ],
        "synergyEquipment": [
            {"equipmentName": "瓶装烈性反应", "role": "爆发增伤", "reason": "侵蚀爆发瞬间与窗口期享受额外爆发伤害加成"},
        ],
        "synergyOperators": [
            {"operatorName": "克莱门莎", "reason": "【阿戈尔】每叠加 20 层（精锐 10 层），全场敌人侵蚀损伤冷却恢复速度 +1%"},
            {"operatorName": "余", "reason": "周围八格敌人触发元素损伤爆发时叠层"},
            {"operatorName": "烛煌", "reason": "攻击范围内敌人触发元素损伤爆发时叠层"},
        ],
    },
]



def main() -> None:
    parser = argparse.ArgumentParser(description="从 PRTS.wiki 同步卫戍协议与全量干员/敌人数据库")
    parser.add_argument("--season", default="", help="指定 AUTOCHESS 赛季代码（默认最新，如 act3autochess）")
    parser.add_argument("--version", default="", help="指定赛季版本代码（默认最新，如 V3_1）")
    args = parser.parse_args()

    for d in (DB_DIR, COV_DIR, OP_DIR, EQ_DIR, ENEMY_DIR):
        d.mkdir(parents=True, exist_ok=True)

    op_icon_cache, eq_icon_cache, cov_effects_fallback, maps_cache = load_legacy_cache()
    sources: list[dict[str, Any]] = []

    print("[1/6] 获取 PRTS 数据版本与核心静态表...")
    prts_version_raw, _ = fetch_url(f"{TORAPPU}/gamedata/latest/excel/data_version.txt")
    prts_version = prts_version_raw.decode("utf-8").strip()

    activity_table = fetch_json_tracked(f"{TORAPPU}/gamedata/latest/excel/activity_table.json", sources)
    char_table = fetch_json_tracked(f"{TORAPPU}/gamedata/latest/excel/character_table.json", sources)
    range_table = fetch_json_tracked(f"{TORAPPU}/gamedata/latest/excel/range_table.json", sources)
    enemy_handbook = fetch_json_tracked(f"{TORAPPU}/gamedata/latest/excel/enemy_handbook_table.json", sources)
    enemy_database_raw = fetch_json_tracked(f"{TORAPPU}/gamedata/latest/levels/enemydata/enemy_database.json", sources)
    gamedata_const = fetch_json_tracked(f"{TORAPPU}/gamedata/latest/excel/gamedata_const.json", sources)

    autochess_root = activity_table["activity"]["AUTOCHESS"]
    season_code = args.season or sorted(autochess_root.keys())[-1]
    season_versions = autochess_root[season_code]
    version_code = args.version or sorted(season_versions.keys())[-1]
    season_data = season_versions[version_code]
    auto_chess_global = activity_table["autoChessData"]
    global_bonds = auto_chess_global["bondInfoDict"]

    print(f"  当前同步赛季: {season_code} / {version_code} | PRTS: {prts_version.splitlines()[0]}")

    # 2. 解析全部干员基础数据
    print("[2/6] 解析全量干员基础数据 (characters.json)...")
    characters = parse_characters(char_table, range_table)

    # 3. 解析盟约与模式池
    print("[3/6] 解析盟约规则与模式池 (covenants.json)...")
    season_bonds = season_data["bondInfoDict"]
    desc_params_dict = season_data.get("effectDescParamDataDict") or {}
    effect_buffs = season_data.get("effectBuffInfoDataDict") or {}

    covenants_list: list[dict[str, Any]] = []
    bond_id_to_name: dict[str, str] = {}
    core_names: list[str] = []
    additional_names: list[str] = []

    sorted_bonds = sorted(
        season_bonds.items(),
        key=lambda kv: (kv[1].get("identifier", 999), kv[0]),
    )
    for bond_id, sb in sorted_bonds:
        gb = global_bonds.get(bond_id, {})
        name = sb.get("name") or gb.get("name") or bond_id
        bond_id_to_name[bond_id] = name
        bond_type = gb.get("bondType", "REGULAR")
        kind = "core" if bond_type == "SEASON" else "additional"
        if kind == "core":
            core_names.append(name)
        else:
            additional_names.append(name)

        eff_id = sb.get("effectId") or ""
        desc_param_entry = desc_params_dict.get(eff_id) or {}
        phase_type = desc_param_entry.get("phaseType") or "NONE"
        phase_counts = desc_param_entry.get("bondPhaseCountList") or []
        min_count = int(sb.get("activeCount", 1))
        if phase_type == "PEOPLE_COUNT" and phase_counts:
            thresholds = [int(x) for x in phase_counts]
            stack_milestones: list[int] = []
        else:
            thresholds = [min_count]
            stack_milestones = [int(x) for x in phase_counts if int(x) > 0] if phase_type == "STACK_COUNT" else []

        tmpl = sb.get("activeConditionTemplate") or ""
        cond = sb.get("activeCondition") or ""
        max_count = min_count if tmpl == "count_threshold_downward" else None
        requires_elite = tmpl == "count_threshold_upward_golden" or cond == "BOARD_ALL_CHESS"
        bench_active = cond == "BOARD_AND_DECK"
        desc_clean = clean_rich_text(sb.get("desc", ""))
        core_bonus = 1 if (bond_id == "maniShip" or "核心盟约的激活人数+1" in desc_clean) else 0

        effects, bb_params = parse_bond_effects_from_prts(
            bond_id, sb, effect_buffs, cov_effects_fallback
        )

        # 盟约图标确保本地存在
        cov_icon_file = COV_DIR / f"{bond_id}.png"
        if not cov_icon_file.exists() or cov_icon_file.stat().st_size == 0:
            icon_name = gb.get("icon") or sb.get("iconId") or f"icon_{bond_id}"
            try_download_file(prts_media_url(f"卫戍协议：盟约_{icon_name}.png"), cov_icon_file)

        covenants_list.append({
            "id": bond_id,
            "name": name,
            "kind": kind,
            "icon": f"./assets/covenants/{bond_id}.png",
            "minimumCount": min_count,
            "maximumCount": max_count,
            "thresholds": thresholds,
            "stackMilestones": stack_milestones,
            "benchActive": bench_active,
            "coreActivationBonus": core_bonus,
            "requiresElite": requires_elite,
            "powerIdList": list(gb.get("powerIdList") or []),
            "officialDesc": desc_clean,
            "effects": effects,
            "blackboardParams": bb_params,
        })

    mode_pools: dict[str, dict[str, list[str]]] = {}
    for m_info in sorted((season_data.get("modeDataDict") or {}).values(), key=lambda x: x.get("sortId", 999)):
        m_name = m_info.get("name")
        if not m_name:
            continue
        m_cores: list[str] = []
        m_adds: list[str] = []
        for bid in m_info.get("activeBondIdList") or []:
            if bid not in bond_id_to_name:
                continue
            cname = bond_id_to_name[bid]
            if global_bonds.get(bid, {}).get("bondType") == "SEASON":
                m_cores.append(cname)
            else:
                m_adds.append(cname)
        mode_pools[m_name] = {
            "coreCovenants": m_cores,
            "additionalCovenants": m_adds,
        }

    # 4. 解析本期卫戍协议参战干员（严格限定当期 charShopChessDatas 非 DIY 棋池，含策略特供隐藏棋子）
    print("[4/6] 解析卫戍协议参战干员 (operators.json) & 装备 (equipment.json)...")
    garrison_dict = season_data.get("garrisonDataDict") or {}
    chess_dict = season_data.get("charChessDataDict") or {}
    shop_chess_dict = season_data.get("charShopChessDatas") or {}

    def extract_traits(chess_obj: dict[str, Any] | None) -> list[dict[str, str]]:
        if not chess_obj:
            return []
        traits: list[dict[str, str]] = []
        for gid in chess_obj.get("garrisonIds") or []:
            g = garrison_dict.get(gid)
            if not g:
                continue
            traits.append({
                "traitType": g.get("eventTypeDesc") or "特质",
                "traitDescription": clean_rich_text(g.get("garrisonDesc")),
            })
        if not traits and chess_obj.get("desc"):
            traits.append({
                "traitType": "作战能力",
                "traitDescription": clean_rich_text(chess_obj.get("desc")),
            })
        return traits

    def split_bonds(bond_ids: list[str]) -> tuple[list[str], list[str]]:
        cores, adds = [], []
        for bid in bond_ids:
            if bid not in bond_id_to_name:
                continue
            cname = bond_id_to_name[bid]
            if global_bonds.get(bid, {}).get("bondType") == "SEASON":
                if cname not in cores:
                    cores.append(cname)
            else:
                if cname not in adds:
                    adds.append(cname)
        return cores, adds

    def calc_chess_stats(char_id: str, chess_obj: dict[str, Any] | None) -> dict[str, Any]:
        ch = char_table.get(char_id) or {}
        phases = ch.get("phases") or []
        if not phases or not chess_obj:
            return {}
        st = chess_obj.get("status") or {}
        p_idx = EVOLVE_PHASE_IDX.get(st.get("evolvePhase", "PHASE_2"), len(phases) - 1)
        lvl = int(st.get("charLevel", 1))
        return interpolate_phase_stats(phases, p_idx, lvl)

    operators_out: list[dict[str, Any]] = []
    fixed_char_ids: set[str] = set()
    missing_op_avatars: list[tuple[str, str]] = []

    # 按 shopLevelSortId 与 chessLevel 排序处理当期商店/隐藏棋子（排除 DIY 自选槽位）
    sorted_shop = sorted(
        shop_chess_dict.items(),
        key=lambda kv: (kv[1].get("chessLevel", 99), kv[1].get("shopLevelSortId", 999)),
    )
    for chess_id, sc in sorted_shop:
        char_id = sc.get("charId")
        if not char_id or sc.get("chessType") == "DIY":
            continue
        if char_id in fixed_char_ids:
            continue
        fixed_char_ids.add(char_id)

        ch_rec = characters.get(char_id)
        name = (ch_rec or {}).get("name") or char_table.get(char_id, {}).get("name") or char_id

        normal_chess = chess_dict.get(chess_id)
        golden_id = sc.get("goldenChessId") or (normal_chess or {}).get("upgradeChessId")
        elite_chess = chess_dict.get(golden_id) if golden_id else None

        cores, adds = split_bonds((normal_chess or {}).get("bondIds") or [])
        icon_path = op_icon_cache.get(name, "")
        if not icon_path or not (ROOT / "public" / icon_path.lstrip("./")).exists():
            icon_path = f"./assets/operators/{char_id}.png"
            missing_op_avatars.append((char_id, icon_path))

        is_hidden = bool(sc.get("isHidden", False))
        operators_out.append({
            "charId": char_id,
            "chessId": chess_id,
            "name": name,
            "icon": icon_path,
            "tier": int(sc.get("chessLevel", 1)),
            "rarity": (ch_rec or {}).get("rarity", 4),
            "profession": (ch_rec or {}).get("profession", ""),
            "professionZh": (ch_rec or {}).get("professionZh", ""),
            "position": (ch_rec or {}).get("position", "MELEE"),
            "coreCovenants": cores,
            "additionalCovenants": adds,
            "selfSelected": False,
            "strategyOnly": is_hidden,
            "obtain": HIDDEN_SHOP_OBTAIN.get(char_id, "策略特供") if is_hidden else "",
            "equipmentSlotCount": int((normal_chess or {}).get("equipSlotNum", 2)),
            "normalTraits": extract_traits(normal_chess),
            "eliteTraits": extract_traits(elite_chess),
            "baseStats": (ch_rec or {}).get("baseStats", {}),
            "chessStats": {
                "normal": calc_chess_stats(char_id, normal_chess),
                "elite": calc_chess_stats(char_id, elite_chess),
            },
        })

    # 装备解析
    trap_shop = season_data.get("trapShopChessDatas") or {}
    trap_chess = season_data.get("trapChessDataDict") or {}
    effect_info = season_data.get("effectInfoDataDict") or {}
    trap_id_to_name: dict[str, str] = {}

    for tid, tc in trap_chess.items():
        if not tc.get("isGolden"):
            eff = effect_info.get(tc.get("effectId") or "") or {}
            tname = eff.get("effectName") or char_table.get(tc.get("charId") or "", {}).get("name") or tid
            trap_id_to_name[tid] = tname

    equipment_out: list[dict[str, Any]] = []
    job_change_activators: list[str] = []
    job_change_equipment: dict[str, str] = {}
    missing_eq_icons: list[tuple[str, str]] = []

    sorted_traps = sorted(
        trap_shop.items(),
        key=lambda kv: (kv[1].get("itemLevel", 99), kv[1].get("shopLevelSortId", 999)),
    )
    for item_id, ts in sorted_traps:
        tc = trap_chess.get(item_id) or {}
        golden_id = ts.get("goldenItemId")
        gc = trap_chess.get(golden_id) if golden_id else None

        eff_n = effect_info.get(tc.get("effectId") or "") or {}
        eff_e = effect_info.get(gc.get("effectId") or "") if gc else {}
        trap_char_id = ts.get("trapId") or tc.get("charId") or ""
        name = eff_n.get("effectName") or char_table.get(trap_char_id, {}).get("name") or item_id

        give_bond_id = tc.get("giveBondId") or ""
        job_cov = bond_id_to_name.get(give_bond_id, "")
        can_give_bond = bool(tc.get("canGiveBond", False))
        if can_give_bond and name not in job_change_activators:
            job_change_activators.append(name)
        if job_cov:
            job_change_equipment[name] = job_cov

        fusion_formula = ""
        if tc.get("canFuse") and tc.get("fuseWith") and tc.get("fuseResult"):
            partner = trap_id_to_name.get(tc["fuseWith"], tc["fuseWith"])
            result_name = trap_id_to_name.get(tc["fuseResult"], tc["fuseResult"])
            fusion_formula = f"{name} + {partner} → {result_name}"

        icon_path = eq_icon_cache.get(name, "")
        if not icon_path or not (ROOT / "public" / icon_path.lstrip("./")).exists():
            safe_stem = hashlib.md5(name.encode("utf-8")).hexdigest()[:16]
            icon_path = f"./assets/equipment/eq_{safe_stem}.png"
            missing_eq_icons.append((name, icon_path))

        equipment_out.append({
            "itemId": item_id,
            "trapId": trap_char_id,
            "name": name,
            "icon": icon_path,
            "tier": int(ts.get("itemLevel", 1)),
            "purchasePrice": int(tc.get("purchasePrice", 1)),
            "normalEffect": clean_rich_text(eff_n.get("effectDesc")),
            "eliteEffect": clean_rich_text(eff_e.get("effectDesc")) if eff_e else "",
            "fusionFormula": fusion_formula,
            "canGiveBond": can_give_bond,
            "giveBondId": give_bond_id,
            "jobChangeCovenant": job_cov,
        })

    # 5. 解析全部可能出现的敌人数据（汇总 enemyInfoDict + specialEnemyInfoDict + enemyRewardTypeDict + bossInfoDict + 官方关卡 JSON）
    print("[5/6] 同步卫戍协议关卡与全量敌人数据库 (enemies.json)...")
    edb_map: dict[str, list[dict[str, Any]]] = {
        item["Key"]: item["Value"] for item in enemy_database_raw.get("enemies", [])
    }
    eh_map: dict[str, dict[str, Any]] = enemy_handbook.get("enemyData") or {}

    enemy_categories: dict[str, set[str]] = {}
    for cat, eids in (season_data.get("enemyInfoDict") or {}).items():
        for eid in eids or []:
            enemy_categories.setdefault(eid, set()).add(cat)

    special_info_map: dict[str, dict[str, Any]] = {}
    for eid, sp in (season_data.get("specialEnemyInfoDict") or {}).items():
        special_info_map[eid] = {
            "type": sp.get("type", ""),
            "isInFirstHalf": bool(sp.get("isInFirstHalf", False)),
            "attachedNormalEnemyIds": list(sp.get("attachedNormalEnemyKeys") or []),
            "attachedEliteEnemyIds": list(sp.get("attachedEliteEnemyKeys") or []),
        }
        for sub_eid in (sp.get("attachedNormalEnemyKeys") or []) + (sp.get("attachedEliteEnemyKeys") or []):
            enemy_categories.setdefault(sub_eid, set())

    reward_enemies = set((season_data.get("enemyRewardTypeDict") or {}).keys())

    # Boss 映射
    boss_by_enemy_id: dict[str, dict[str, Any]] = {}
    season_bosses = season_data.get("bossInfoDict") or {}
    global_bosses = auto_chess_global.get("bossInfoDict") or {}
    mode_id_to_name = {
        mid: minfo.get("name", mid)
        for mid, minfo in (season_data.get("modeDataDict") or {}).items()
    }
    for bid, sb in season_bosses.items():
        gb = global_bosses.get(bid) or {}
        eid = gb.get("enemyId") or ""
        if not eid:
            continue
        blood_by_mode = {
            mode_id_to_name.get(mid, mid): int(hp)
            for mid, hp in (sb.get("bloodDataDict") or {}).items()
        }
        boss_by_enemy_id[eid] = {
            "bossId": bid,
            "sortId": int(sb.get("sortId", 99)),
            "isHidingBoss": bool(sb.get("isHidingBoss", False)),
            "bloodByMode": blood_by_mode,
        }

    # 扫描 battleDataDict 中当前赛季的官方关卡（提取波次敌人与出现回合）
    season_prefix = f"activities/{season_code}/"
    level_rounds: dict[str, set[int]] = {}
    for _mode_id, round_dict in (season_data.get("battleDataDict") or {}).items():
        for rnd_str, entries in round_dict.items():
            rnd_num = int(rnd_str) if str(rnd_str).isdigit() else 0
            for e in entries:
                lid = (e.get("levelId") or "").lower()
                if lid.startswith(season_prefix):
                    level_rounds.setdefault(lid, set()).add(rnd_num)

    wave_enemies: set[str] = set()
    enemy_rounds: dict[str, set[int]] = {}

    def fetch_level_enemies(lid: str) -> tuple[str, list[str]]:
        url = f"{TORAPPU}/gamedata/latest/levels/{lid}.json"
        raw, _ = fetch_url(url, retries=3, timeout=20)
        lvl_json = json.loads(raw.decode("utf-8"))
        refs = [r["id"] for r in (lvl_json.get("enemyDbRefs") or []) if r.get("id")]
        return lid, refs

    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = [pool.submit(fetch_level_enemies, lid) for lid in sorted(level_rounds)]
        for fut in as_completed(futures):
            try:
                lid, refs = fut.result()
                rnds = level_rounds[lid]
                for eid in refs:
                    wave_enemies.add(eid)
                    enemy_rounds.setdefault(eid, set()).update(rnds)
            except Exception as err:
                print(f"  [警告] 关卡读取跳过: {err}")

    all_enemy_ids = (
        set(enemy_categories.keys())
        | set(special_info_map.keys())
        | reward_enemies
        | set(boss_by_enemy_id.keys())
        | wave_enemies
    )

    enemies_out: list[dict[str, Any]] = []
    for eid in sorted(all_enemy_ids):
        db_levels = edb_map.get(eid) or []
        hb = eh_map.get(eid) or {}
        if not db_levels and not hb:
            continue

        lvl0_raw = db_levels[0]["enemyData"] if db_levels else {}
        lvl0 = resolve_enemy_attr(lvl0_raw)
        attrs = resolve_enemy_attr(lvl0_raw.get("attributes") or {})
        if not attrs and len(db_levels) > 1:
            attrs = resolve_enemy_attr(db_levels[1]["enemyData"].get("attributes") or {})

        roles: list[str] = []
        if eid in boss_by_enemy_id:
            roles.append("boss")
        if eid in special_info_map:
            roles.append("special")
        if eid in reward_enemies:
            roles.append("reward")
        if eid in wave_enemies:
            roles.append("wave")

        boss_info = boss_by_enemy_id.get(eid)
        abilities = [
            {
                "text": clean_rich_text(ab.get("text")),
                "textFormat": ab.get("textFormat") or "NORMAL",
            }
            for ab in (hb.get("abilityList") or [])
            if ab.get("text")
        ]

        enemies_out.append({
            "enemyId": eid,
            "enemyIndex": hb.get("enemyIndex") or "",
            "name": hb.get("name") or lvl0.get("name") or eid,
            "enemyLevel": hb.get("enemyLevel") or ("BOSS" if boss_info else "NORMAL"),
            "icon": f"./assets/enemies/{eid}.png",
            "roles": roles,
            "categories": sorted(enemy_categories.get(eid, set())),
            "isBoss": bool(boss_info),
            "bossId": boss_info["bossId"] if boss_info else "",
            "isHidingBoss": boss_info["isHidingBoss"] if boss_info else False,
            "bossBloodByMode": boss_info["bloodByMode"] if boss_info else {},
            "specialInfo": special_info_map.get(eid),
            "appearRounds": sorted(r for r in enemy_rounds.get(eid, set()) if r > 0),
            "damageType": list(hb.get("damageType") or []),
            "applyWay": str(lvl0.get("applyWay") or ""),
            "motion": str(lvl0.get("motion") or "WALK"),
            "description": clean_rich_text(hb.get("description") or lvl0.get("description")),
            "abilities": abilities,
            "stats": {
                "maxHp": int(round(float(attrs.get("maxHp") or 0))),
                "atk": int(round(float(attrs.get("atk") or 0))),
                "def": int(round(float(attrs.get("def") or 0))),
                "magicResistance": round(float(attrs.get("magicResistance") or 0.0), 1),
                "moveSpeed": round(float(attrs.get("moveSpeed") or 0.0), 2),
                "attackSpeed": round(float(attrs.get("attackSpeed") or 100.0), 1),
                "baseAttackTime": round(float(attrs.get("baseAttackTime") or 1.0), 2),
                "rangeRadius": round(float(attrs.get("rangeRadius") or 0.0), 2),
                "massLevel": int(attrs.get("massLevel") or 0),
                "lifePointReduce": int(lvl0.get("lifePointReduce") or attrs.get("lifePointReduce") or 1),
                "tauntLevel": int(attrs.get("tauntLevel") or 0),
            },
            "immunities": {
                "stun": bool(attrs.get("stunImmune", False)),
                "silence": bool(attrs.get("silenceImmune", False)),
                "sleep": bool(attrs.get("sleepImmune", False)),
                "frozen": bool(attrs.get("frozenImmune", False)),
                "levitate": bool(attrs.get("levitateImmune", False)),
                "disarmedCombat": bool(attrs.get("disarmedCombatImmune", False)),
                "feared": bool(attrs.get("fearedImmune", False)),
            },
        })

    # 排序：Boss 置顶，其次 ELITE，其次 NORMAL
    level_rank = {"BOSS": 0, "ELITE": 1, "NORMAL": 2}
    enemies_out.sort(key=lambda e: (level_rank.get(e["enemyLevel"], 3), e["enemyIndex"], e["name"]))

    # 6. 构建异常效果与卫戍协同图鉴 (statusEffects.json)
    term_dict = gamedata_const.get("termDescriptionDict") or {}
    status_effects_out: list[dict[str, Any]] = []
    for sdef in STATUS_EFFECT_DEFS:
        term_entry = term_dict.get(sdef["termKey"]) or {}
        official_desc = clean_rich_text(term_entry.get("description")) or sdef.get("fallbackDesc", "")
        imm_field = sdef.get("immunityField") or ""
        immune_enemies = sum(1 for e in enemies_out if imm_field and e["immunities"].get(imm_field))
        immune_bosses = sum(1 for e in enemies_out if imm_field and e["isBoss"] and e["immunities"].get(imm_field))

        status_effects_out.append({
            "id": sdef["id"],
            "termKey": sdef["termKey"],
            "name": sdef["name"],
            "officialTermName": term_entry.get("termName") or sdef["name"],
            "aliases": sdef["aliases"],
            "category": sdef["category"],
            "categoryLabel": sdef["categoryLabel"],
            "description": official_desc,
            "affectedByResist": bool(sdef["affectedByResist"]),
            "affectedByExpeller": bool(sdef["affectedByExpeller"]),
            "immunityField": imm_field,
            "immuneEnemyCount": immune_enemies,
            "immuneBossCount": immune_bosses,
            "synergyCovenants": sdef["synergyCovenants"],
            "synergyEquipment": sdef["synergyEquipment"],
            "synergyOperators": sdef["synergyOperators"],
        })

    # 7. 并发增量下载缺失干员/装备/敌人图标
    print("[6/6] 并发补齐本地图标资产并执行数据库完整性校验...")

    def download_op_avatar(pair: tuple[str, str]) -> tuple[str, bool]:
        cid, rel = pair
        dest = ROOT / "public" / rel.lstrip("./")
        ok = try_download_file(f"{TORAPPU}/assets/char_avatar/{cid}.png", dest)
        return cid, ok

    def download_eq_icon(pair: tuple[str, str]) -> tuple[str, bool]:
        eq_name, rel = pair
        dest = ROOT / "public" / rel.lstrip("./")
        wiki_name = EQUIP_WIKI_NAME_MAP.get(eq_name, eq_name)
        ok = try_download_file(prts_media_url(f"卫戍协议_{wiki_name}.png"), dest)
        return eq_name, ok

    def download_enemy_icon(enemy: dict[str, Any]) -> tuple[str, bool]:
        eid = enemy["enemyId"]
        dest = ENEMY_DIR / f"{eid}.png"
        if try_download_file(f"{TORAPPU}/assets/enemy_icon/{eid}.png", dest):
            return eid, True
        # 若衍生 ID（如 _2 / _3）无独立图标，回退尝试基础敌人 ID
        base_id = re.sub(r"_\d+$", "", eid)
        if base_id != eid and try_download_file(f"{TORAPPU}/assets/enemy_icon/{base_id}.png", dest):
            return eid, True
        enemy["icon"] = ""
        return eid, False

    with ThreadPoolExecutor(max_workers=12) as pool:
        futs = []
        for pair in missing_op_avatars:
            futs.append(pool.submit(download_op_avatar, pair))
        for pair in missing_eq_icons:
            futs.append(pool.submit(download_eq_icon, pair))
        for enemy in enemies_out:
            futs.append(pool.submit(download_enemy_icon, enemy))
        for f in as_completed(futs):
            f.result()

    # 构建赏金敌人汇总数据库 (bounties.json)
    enemy_by_id = {e["enemyId"]: e for e in enemies_out}
    reward_type_dict = season_data.get("enemyRewardTypeDict") or {}
    effect_buff_dict = season_data.get("effectBuffInfoDataDict") or {}
    bounty_cards_by_enemy: dict[str, list[dict[str, Any]]] = {}

    for eff_id, eff_obj in effect_info.items():
        if eff_obj.get("effectType") != "ENEMY_GAIN":
            continue
        card_name = eff_obj.get("effectName") or eff_id
        card_desc = clean_rich_text(eff_obj.get("effectDesc"))
        price = int(eff_obj.get("enemyPrice") or 0)
        buffs = effect_buff_dict.get(eff_id) or []
        for b in buffs:
            bb_map = {bb.get("key"): bb for bb in (b.get("blackboard") or []) if bb.get("key")}
            eid = (bb_map.get("enemy_id") or {}).get("valueStr") or ""
            if not eid:
                continue
            coin = int(round(float((bb_map.get("coin") or {}).get("value") or price or 0)))
            cnt = int(round(float((bb_map.get("count") or {}).get("value") or 1)))
            rnd = int(round(float((bb_map.get("round") or {}).get("value") or 1)))
            if "特训" in card_name:
                card_kind = "training"
            elif "多轮" in card_name or rnd >= 99:
                card_kind = "multi_round"
            else:
                card_kind = "bounty"
            existing_cards = bounty_cards_by_enemy.setdefault(eid, [])
            if not any(c["effectId"] == eff_id for c in existing_cards):
                existing_cards.append({
                    "effectId": eff_id,
                    "name": card_name,
                    "desc": card_desc,
                    "rewardCoin": coin,
                    "spawnCount": cnt,
                    "durationRounds": rnd,
                    "kind": card_kind,
                })

    bounty_enemy_ids = sorted(set(reward_type_dict.keys()) | set(bounty_cards_by_enemy.keys()))
    bounties_out: list[dict[str, Any]] = []
    for eid in bounty_enemy_ids:
        en = enemy_by_id.get(eid)
        if not en:
            continue
        cards = bounty_cards_by_enemy.get(eid) or []
        max_coin = max((c["rewardCoin"] for c in cards), default=1)
        has_multi_round = any(c["kind"] == "multi_round" or c["durationRounds"] > 1 for c in cards)
        bounties_out.append({
            "enemyId": en["enemyId"],
            "enemyIndex": en["enemyIndex"],
            "name": en["name"],
            "enemyLevel": en["enemyLevel"],
            "icon": en["icon"],
            "motion": en["motion"],
            "damageType": en["damageType"],
            "categories": en["categories"],
            "description": en["description"],
            "abilities": en["abilities"],
            "stats": en["stats"],
            "immunities": en["immunities"],
            "rewardType": reward_type_dict.get(eid, "enemy_kill"),
            "maxCoin": max_coin,
            "hasMultiRound": has_multi_round,
            "bountyCards": cards,
        })
    bounties_out.sort(key=lambda b: (-b["maxCoin"], level_rank.get(b["enemyLevel"], 3), b["name"]))

    # 合并地图与 PRTS 模式开放信息
    stage_datas = season_data.get("stageDatasDict") or {}
    maps_out = []
    for m in maps_cache:
        st_key = f"{season_code}_{m['id']}"
        st_info = stage_datas.get(st_key) or {}
        mode_names = [mode_id_to_name.get(mid, mid) for mid in (st_info.get("mode") or [])]
        maps_out.append({
            "id": m["id"],
            "stageId": st_key,
            "name": m["name"],
            "cells": m["cells"],
            "routes": m.get("routes", []),
            "modes": mode_names,
        })

    # 完整性强校验
    cov_names_set = {c["name"] for c in covenants_list}
    errors: list[str] = []
    if len(covenants_list) < 20:
        errors.append(f"盟约数量异常: {len(covenants_list)}")
    if len(characters) < 400:
        errors.append(f"全量干员数量异常: {len(characters)}")
    expected_shop_char_ids = {
        sc.get("charId")
        for sc in shop_chess_dict.values()
        if sc.get("charId") and sc.get("chessType") != "DIY"
    }
    if len(operators_out) < 140 or len(operators_out) != len(expected_shop_char_ids):
        errors.append(
            f"卫戍参战干员数量与 PRTS 当期商店棋池不一致: {len(operators_out)} != {len(expected_shop_char_ids)}"
        )
    if any(o.get("selfSelected") or int(o.get("tier", 0)) <= 0 for o in operators_out):
        errors.append("operators.json 不应包含非当期自选协防 (selfSelected / tier=0) 干员")
    if len(equipment_out) < 60:
        errors.append(f"装备数量异常: {len(equipment_out)}")
    if len(enemies_out) < 100 or sum(1 for e in enemies_out if e["isBoss"]) < 10:
        errors.append(f"敌人或领袖数据异常: enemies={len(enemies_out)}")
    if len(bounties_out) < len(reward_type_dict):
        errors.append(f"赏金敌人覆盖不足: bounties={len(bounties_out)} < {len(reward_type_dict)}")
    for b in bounties_out:
        for c in b["bountyCards"]:
            if RICH_TAG_RE.search(c["desc"]):
                errors.append(f"赏金卡存在未清洗标签: {b['name']} -> {c['effectId']}")

    for op in operators_out:
        if op["charId"] not in characters:
            errors.append(f"外键缺失: operator {op['name']} ({op['charId']}) 不在 characters.json")
        for cn in op["coreCovenants"] + op["additionalCovenants"]:
            if cn not in cov_names_set:
                errors.append(f"未知盟约: {op['name']} -> {cn}")
    eq_names_set = {e["name"] for e in equipment_out}
    op_names_set = {o["name"] for o in operators_out}
    for eq in equipment_out:
        if eq["jobChangeCovenant"] and eq["jobChangeCovenant"] not in cov_names_set:
            errors.append(f"未知转职盟约: {eq['name']} -> {eq['jobChangeCovenant']}")
    for st in status_effects_out:
        if not st["description"]:
            errors.append(f"异常状态缺少官方描述: {st['name']}")
        if RICH_TAG_RE.search(st["description"]):
            errors.append(f"异常状态存在未清洗标签: {st['name']}")
        for sc in st["synergyCovenants"]:
            if sc["covenantName"] not in cov_names_set:
                errors.append(f"异常协同盟约不存在: {st['name']} -> {sc['covenantName']}")
        for se in st["synergyEquipment"]:
            if se["equipmentName"] not in eq_names_set:
                errors.append(f"异常协同装备不存在: {st['name']} -> {se['equipmentName']}")
        for so in st["synergyOperators"]:
            if so["operatorName"] not in op_names_set:
                errors.append(f"异常协同干员不存在: {st['name']} -> {so['operatorName']}")

    if errors:
        for e in errors[:20]:
            print("  [校验失败]", e)
        raise SystemExit(1)

    # 写入结构化 JSON 数据库
    metadata_payload = {
        "schemaVersion": "2.0.0",
        "prtsDataVersion": prts_version,
        "season": f"{season_code} ({version_code})",
        "seasonCode": season_code,
        "versionCode": version_code,
        "syncedAt": datetime.now(timezone.utc).isoformat(),
        "counts": {
            "covenants": len(covenants_list),
            "characters": len(characters),
            "operators": len(operators_out),
            "regularOperators": sum(1 for o in operators_out if not o["selfSelected"]),
            "selfSelectedOperators": sum(1 for o in operators_out if o["selfSelected"]),
            "equipment": len(equipment_out),
            "enemies": len(enemies_out),
            "bossEnemies": sum(1 for e in enemies_out if e["isBoss"]),
            "specialEnemies": sum(1 for e in enemies_out if "special" in e["roles"]),
            "bounties": len(bounties_out),
            "statusEffects": len(status_effects_out),
            "maps": len(maps_out),
        },
        "sources": sources,
    }

    covenants_payload = {
        "covenants": covenants_list,
        "coreCovenants": core_names,
        "additionalCovenants": additional_names,
        "jobChangeActivators": job_change_activators,
        "jobChangeEquipment": job_change_equipment,
        "modePools": mode_pools,
    }

    (DB_DIR / "metadata.json").write_text(json.dumps(metadata_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    (DB_DIR / "covenants.json").write_text(json.dumps(covenants_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    (DB_DIR / "characters.json").write_text(json.dumps({"characters": list(characters.values())}, ensure_ascii=False, indent=2), encoding="utf-8")
    (DB_DIR / "operators.json").write_text(json.dumps({"operators": operators_out}, ensure_ascii=False, indent=2), encoding="utf-8")
    (DB_DIR / "equipment.json").write_text(json.dumps({"equipment": equipment_out}, ensure_ascii=False, indent=2), encoding="utf-8")
    (DB_DIR / "enemies.json").write_text(json.dumps({"enemies": enemies_out}, ensure_ascii=False, indent=2), encoding="utf-8")
    (DB_DIR / "bounties.json").write_text(json.dumps({"bounties": bounties_out}, ensure_ascii=False, indent=2), encoding="utf-8")
    (DB_DIR / "statusEffects.json").write_text(json.dumps({"statusEffects": status_effects_out}, ensure_ascii=False, indent=2), encoding="utf-8")
    (DB_DIR / "maps.json").write_text(json.dumps({"maps": maps_out}, ensure_ascii=False, indent=2), encoding="utf-8")

    enemy_icons_ok = sum(1 for e in enemies_out if e["icon"])
    print(
        f"PRTS 同步完成！PRTS={prts_version.splitlines()[0]} | "
        f"盟约={len(covenants_list)} | 全量干员={len(characters)} | "
        f"卫戍干员={len(operators_out)} | 装备={len(equipment_out)} | "
        f"敌人={len(enemies_out)} (Boss={metadata_payload['counts']['bossEnemies']}, 图标={enemy_icons_ok}/{len(enemies_out)}) | "
        f"赏金敌人={len(bounties_out)} | 异常状态={len(status_effects_out)} | 地图={len(maps_out)}"
    )


if __name__ == "__main__":
    main()
