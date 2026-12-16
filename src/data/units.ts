import type { Grade, Recipe, Skill, UnitDef } from '../core/types';

export const GRADE_ORDER: Grade[] = ['common', 'uncommon', 'special', 'unique', 'rare', 'randomOnly', 'legend', 'hidden'];
export const GRADE_NAME: Record<Grade, string> = {
  common: '흔함', uncommon: '안흔함', special: '특별함', unique: '특수함', rare: '희귀함', randomOnly: '랜덤전용', legend: '전설', hidden: '히든',
};
export const GRADE_COLOR: Record<Grade, number> = {
  common: 0x9e9e9e, uncommon: 0x5cb85c, special: 0x4a90e2, unique: 0xe056fd, rare: 0x9b59b6, randomOnly: 0x1abc9c, legend: 0xf39c12, hidden: 0xe74c3c,
};

type More = Partial<Pick<UnitDef, 'splash' | 'armorAura' | 'slowAura' | 'atkAura' | 'aspdAura' | 'skills' | 'tags'>>;
const list: UnitDef[] = [];
function U(id: string, name: string, grade: Grade, glyph: string, dmg: UnitDef['dmg'], atk: number, interval: number, range: number, more: More = {}) {
  list.push({ id, name, grade, glyph, dmg, atk, interval, range, splash: 0, armorAura: 0, slowAura: 0, atkAura: 0, aspdAura: 0, skills: [], tags: [], ...more });
}
const hit = (p: number, mult: number, radius = 0): Skill => ({ trigger: 'chance', p, effect: { kind: 'damage', mult, radius } });
const stunHit = (p: number, sec: number, radius = 0): Skill => ({ trigger: 'chance', p, effect: { kind: 'stun', sec, radius } });
const shredHit = (p: number, armor: number, sec: number): Skill => ({ trigger: 'chance', p, effect: { kind: 'shred', armor, sec } });
const bossHit = (p: number, pct: number): Skill => ({ trigger: 'chance', p, effect: { kind: 'bossPct', pct } });
const cast = (cost: number, effect: Skill['effect']): Skill => ({ trigger: 'mana', cost, effect });

// 흔함 9: 기본 병과
U('swordsman', '검사', 'common', '검', 'phys', 14, 1.0, 280);
U('archer', '궁수', 'common', '궁', 'phys', 10, 0.8, 380);
U('apprentice', '견습 마법사', 'common', '마', 'magic', 16, 1.2, 320);
U('spearman', '창병', 'common', '창', 'phys', 13, 1.0, 300);
U('rogue', '도적', 'common', '도', 'phys', 9, 0.6, 260, { tags: ['blink'] });
U('acolyte', '견습 사제', 'common', '사', 'magic', 11, 1.0, 320);
U('axeman', '도끼 전사', 'common', '전', 'phys', 18, 1.3, 260);
U('crossbow', '석궁병', 'common', '석', 'blast', 22, 1.6, 360);
U('elementalist', '정령술사', 'common', '정', 'magic', 12, 1.0, 340);

// 안흔함 10
U('knight', '기사', 'uncommon', '기', 'phys', 38, 1.0, 300);
U('ranger', '레인저', 'uncommon', '레', 'phys', 26, 0.7, 400);
U('battlemage', '전투 마법사', 'uncommon', '투', 'magic', 40, 1.1, 320);
U('priest', '사제', 'uncommon', '제', 'magic', 32, 1.0, 340);
U('berserker', '광전사', 'uncommon', '광', 'phys', 30, 0.6, 260);
U('sniper', '저격수', 'uncommon', '저', 'blast', 70, 1.8, 440);
U('pyromancer', '화염술사', 'uncommon', '화', 'magic', 30, 1.2, 320, { splash: 60 });
U('lancer', '창기병', 'uncommon', '랜', 'phys', 36, 0.9, 300);
U('assassin', '암살자', 'uncommon', '암', 'blast', 55, 1.4, 280, { skills: [hit(0.15, 2)], tags: ['blink'] });
U('shaman', '주술사', 'uncommon', '주', 'magic', 28, 0.9, 340);

// 특별함 14
U('paladin', '성기사', 'special', '성', 'phys', 85, 1.0, 300);
U('falconer', '매사냥꾼', 'special', '매', 'phys', 60, 0.6, 420, { tags: ['fly'] });
U('frostmage', '얼음술사', 'special', '얼', 'magic', 80, 1.1, 340, { splash: 50 });
U('gladiator', '검투사', 'special', '검', 'phys', 75, 0.7, 280);
U('shadowblade', '그림자 칼날', 'special', '칼', 'blast', 140, 1.4, 300, { skills: [hit(0.2, 2)], tags: ['blink'] });
U('flamecaster', '불꽃 마도사', 'special', '불', 'magic', 70, 1.2, 340, { splash: 80 });
U('dragoon', '용기병', 'special', '병', 'phys', 90, 1.0, 320);
U('druid', '드루이드', 'special', '드', 'magic', 72, 1.0, 360);
U('warpriest', '전쟁 사제', 'special', '쟁', 'magic', 82, 1.1, 320);
U('musketeer', '화승총병', 'special', '총', 'blast', 160, 1.8, 460);
U('guardian', '철벽 수호자', 'special', '철', 'phys', 70, 1.0, 280, { skills: [hit(0.1, 3, 80)] });
U('windarcher', '바람 궁수', 'special', '바', 'phys', 55, 0.5, 420);
U('poisoner', '독술사', 'special', '독', 'magic', 76, 1.0, 340, { skills: [shredHit(0.25, 3, 3)] });
U('stormcaller', '번개술사', 'special', '번', 'magic', 78, 1.1, 360, { splash: 70 });

// 특수함 4: 고급 도박의 1% 대박으로만 나온다
U('wanderer', '떠돌이 영웅', 'unique', '떠', 'phys', 320, 0.8, 340, { skills: [hit(0.15, 3)] });
U('goldgolem', '황금 골렘', 'unique', '골', 'phys', 380, 1.2, 280, { skills: [hit(0.1, 2, 100)] });
U('starfairy', '별빛 요정', 'unique', '별', 'magic', 300, 0.9, 400, { splash: 60 });
U('turtle', '고대 거북', 'unique', '북', 'magic', 260, 1.0, 340, { skills: [hit(0.2, 2, 80)] });

// 희귀함 16: 작은 오라가 붙기 시작한다
U('templar', '성당 기사단장', 'rare', '단', 'phys', 200, 1.0, 320, { armorAura: 5 });
U('eaglelord', '독수리 군주', 'rare', '수', 'phys', 140, 0.5, 440, { slowAura: 10, tags: ['fly'] });
U('frostwitch', '서리 마녀', 'rare', '서', 'magic', 170, 1.1, 360, { splash: 60, slowAura: 15 });
U('warlord', '전쟁군주', 'rare', '군', 'phys', 210, 0.8, 300, { atkAura: 5 });
U('nightstalker', '밤의 추적자', 'rare', '밤', 'blast', 380, 1.5, 320, { armorAura: 6, skills: [hit(0.2, 2.5)], tags: ['blink'] });
U('infernal', '지옥불 마도사', 'rare', '옥', 'magic', 180, 1.2, 360, { splash: 100 });
U('dragonknight', '용기사', 'rare', '용', 'phys', 220, 1.0, 320, { armorAura: 8, tags: ['fly'] });
U('archdruid', '대드루이드', 'rare', '대', 'magic', 160, 1.0, 380, { slowAura: 10 });
U('inquisitor', '이단심문관', 'rare', '심', 'magic', 190, 1.1, 340, { armorAura: 10 });
U('cannoneer', '포격수', 'rare', '포', 'blast', 420, 2.0, 460, { splash: 80 });
U('bulwark', '성벽 수호자', 'rare', '벽', 'phys', 180, 1.0, 280, { armorAura: 7, skills: [hit(0.12, 3, 100)] });
U('tempest', '폭풍 궁수', 'rare', '풍', 'phys', 130, 0.45, 440, { aspdAura: 5 });
U('plaguedoctor', '역병 의사', 'rare', '역', 'magic', 170, 1.0, 340, { armorAura: 8, skills: [shredHit(0.25, 6, 3)] });
U('thunderlord', '뇌전 마도사', 'rare', '뇌', 'magic', 190, 1.1, 380, { splash: 90 });
U('starseer', '별 점술사', 'rare', '점', 'magic', 260, 0.9, 420, { slowAura: 12, splash: 60 });
U('goldenknight', '황금 기사', 'rare', '황', 'phys', 300, 0.9, 320, { armorAura: 6, skills: [hit(0.15, 3)] });

// 전설 14: 큰 오라, 스턴, 보스딜러
U('sunknight', '태양의 기사', 'legend', '태', 'phys', 620, 1.0, 340, { armorAura: 35, skills: [stunHit(0.12, 1.2)] });
U('frostqueen', '서리 여왕', 'legend', '여', 'magic', 520, 1.1, 380, { splash: 80, slowAura: 40, skills: [cast(8, { kind: 'stun', sec: 1.5, radius: 140 })] });
U('stormking', '폭풍의 왕', 'legend', '왕', 'magic', 560, 1.0, 400, { splash: 100, skills: [stunHit(0.08, 1)] });
U('shadowlord', '그림자 군주', 'legend', '그', 'blast', 1400, 1.6, 340, { skills: [bossHit(0.2, 0.6)] });
U('dragonrider', '고룡 기수', 'legend', '룡', 'phys', 640, 0.9, 360, { armorAura: 20, tags: ['fly'] });
U('archmage', '현자 대마법사', 'legend', '현', 'magic', 700, 1.3, 400, { splash: 140, skills: [cast(6, { kind: 'damage', mult: 4, radius: 160 })] });
U('saint', '성녀', 'legend', '녀', 'magic', 480, 1.0, 380, { armorAura: 30, atkAura: 20 });
U('titan', '거신', 'legend', '신', 'phys', 900, 1.2, 300, { armorAura: 30, skills: [cast(10, { kind: 'stun', sec: 2, radius: 160 })] });
U('reaper', '죽음의 사신', 'legend', '죽', 'magic', 600, 1.0, 360, { armorAura: 20, slowAura: 10 });
U('treewarden', '세계수 수호자', 'legend', '세', 'magic', 500, 1.0, 400, { slowAura: 25, aspdAura: 20 });
U('siegelord', '공성 장군', 'legend', '공', 'blast', 1600, 2.0, 480, { splash: 100, skills: [bossHit(0.25, 0.8)] });
U('hero', '전설의 용사', 'legend', '웅', 'phys', 900, 0.8, 340, { skills: [stunHit(0.1, 1.2), bossHit(0.15, 0.5)] });
U('phoenix', '불사조 술사', 'legend', '조', 'magic', 620, 1.1, 380, { splash: 120, skills: [hit(0.2, 3, 120)] });
U('treasureking', '보물왕', 'legend', '보', 'phys', 700, 0.9, 340, { armorAura: 15 });

// 랜덤전용 6: 조합으로는 안 나오고 랜덤 위습·유닛 도박의 낮은 확률로만
U('moonblade', '달빛 검객', 'randomOnly', '달', 'phys', 450, 0.8, 340, { skills: [hit(0.2, 2.5)] });
U('stormdrake', '폭풍 비룡', 'randomOnly', '비', 'magic', 420, 1.0, 400, { splash: 80, slowAura: 10, tags: ['fly'] });
U('runesmith', '룬 대장장이', 'randomOnly', '룬', 'phys', 400, 1.0, 300, { armorAura: 12 });
U('oracle', '신탁의 무녀', 'randomOnly', '탁', 'magic', 380, 1.0, 420, { atkAura: 8 });
U('beastking', '야수왕', 'randomOnly', '야', 'phys', 520, 0.9, 300, { skills: [bossHit(0.15, 0.4)] });
U('chronomage', '시간술사', 'randomOnly', '시', 'magic', 400, 1.2, 380, { aspdAura: 10 });

// 히든 8: 숨은 조합식(목재 없음), 전설급
U('lightbringer', '빛의 인도자', 'hidden', '빛', 'phys', 800, 1.0, 360, { armorAura: 25, skills: [cast(8, { kind: 'stun', sec: 1.5, radius: 150 })] });
U('moonsage', '달의 현자', 'hidden', '월', 'magic', 620, 1.0, 420, { splash: 100, slowAura: 35 });
U('soulreaper', '혼을 거두는 자', 'hidden', '혼', 'blast', 1800, 1.6, 360, { skills: [bossHit(0.25, 0.8)] });
U('skylord', '천공의 군주', 'hidden', '천', 'phys', 420, 0.5, 460, { aspdAura: 15 });
U('stormgod', '운뢰신', 'hidden', '운', 'magic', 760, 1.2, 420, { splash: 140, skills: [stunHit(0.1, 1.2, 120)] });
U('polarwitch', '극지의 마녀', 'hidden', '극', 'magic', 600, 1.1, 380, { splash: 90, slowAura: 30, armorAura: 10 });
U('mastersmith', '전설의 명장', 'hidden', '명', 'phys', 700, 1.0, 320, { armorAura: 30, atkAura: 10 });
U('phantom', '환영 검사', 'hidden', '환', 'blast', 1500, 1.3, 340, { skills: [bossHit(0.2, 0.6), hit(0.2, 2)] });

export const UNITS: Record<string, UnitDef> = Object.fromEntries(list.map(u => [u.id, u]));

const rl: Recipe[] = [];
function R(out: string, mats: string[], gold = 0) {
  rl.push({ out, mats, wood: UNITS[out].grade === 'legend' ? 3 : 0, gold });
}
// 안흔함
R('knight', ['swordsman', 'swordsman', 'spearman']);
R('ranger', ['archer', 'rogue']);
R('battlemage', ['apprentice', 'swordsman']);
R('priest', ['acolyte', 'acolyte']);
R('berserker', ['axeman', 'axeman', 'rogue']);
R('sniper', ['crossbow', 'archer']);
R('pyromancer', ['elementalist', 'apprentice']);
R('lancer', ['spearman', 'spearman', 'axeman']);
R('assassin', ['rogue', 'rogue', 'crossbow']);
R('shaman', ['elementalist', 'acolyte']);
// 특별함
R('paladin', ['knight', 'priest']);
R('falconer', ['ranger', 'archer', 'archer']);
R('frostmage', ['battlemage', 'elementalist']);
R('gladiator', ['berserker', 'swordsman']);
R('shadowblade', ['assassin', 'rogue']);
R('flamecaster', ['pyromancer', 'apprentice', 'apprentice']);
R('dragoon', ['lancer', 'spearman']);
R('druid', ['shaman', 'archer']);
R('warpriest', ['priest', 'axeman']);
R('musketeer', ['sniper', 'crossbow']);
R('guardian', ['knight', 'spearman', 'swordsman']);
R('windarcher', ['ranger', 'elementalist']);
R('poisoner', ['assassin', 'shaman']);
R('stormcaller', ['battlemage', 'shaman']);
// 희귀함
R('templar', ['paladin', 'knight', 'gladiator']);
R('eaglelord', ['falconer', 'windarcher']);
R('frostwitch', ['frostmage', 'shaman']);
R('warlord', ['gladiator', 'berserker', 'knight']);
R('nightstalker', ['shadowblade', 'assassin']);
R('infernal', ['flamecaster', 'pyromancer']);
R('dragonknight', ['dragoon', 'paladin']);
R('archdruid', ['druid', 'shaman', 'elementalist']);
R('inquisitor', ['warpriest', 'paladin']);
R('cannoneer', ['musketeer', 'sniper']);
R('bulwark', ['guardian', 'knight']);
R('tempest', ['windarcher', 'stormcaller']);
R('plaguedoctor', ['poisoner', 'warpriest']);
R('thunderlord', ['stormcaller', 'battlemage', 'apprentice']);
R('starseer', ['starfairy', 'druid']);
R('goldenknight', ['goldgolem', 'paladin']);
// 전설 (목재 3)
R('sunknight', ['templar', 'dragonknight', 'paladin']);
R('frostqueen', ['frostwitch', 'frostmage', 'archdruid']);
R('stormking', ['tempest', 'thunderlord']);
R('shadowlord', ['nightstalker', 'shadowblade', 'assassin']);
R('dragonrider', ['dragonknight', 'eaglelord']);
R('archmage', ['infernal', 'thunderlord']);
R('saint', ['inquisitor', 'warpriest', 'priest']);
R('titan', ['bulwark', 'warlord', 'turtle']);
R('reaper', ['plaguedoctor', 'poisoner', 'nightstalker']);
R('treewarden', ['archdruid', 'starseer']);
R('siegelord', ['cannoneer', 'musketeer']);
R('hero', ['wanderer', 'warlord']);
R('phoenix', ['infernal', 'flamecaster']);
R('treasureking', ['goldenknight', 'warlord']);
// 히든 (목재 없음, 처음엔 ??? 로 보임)
R('lightbringer', ['templar', 'inquisitor', 'paladin']);
R('moonsage', ['archdruid', 'frostwitch', 'moonblade']);
R('soulreaper', ['nightstalker', 'plaguedoctor']);
R('skylord', ['eaglelord', 'tempest', 'falconer']);
R('stormgod', ['thunderlord', 'stormcaller', 'stormdrake']);
R('polarwitch', ['frostwitch', 'frostmage', 'poisoner']);
R('mastersmith', ['bulwark', 'warlord', 'guardian']);
R('phantom', ['shadowblade', 'nightstalker', 'windarcher']);

export const RECIPES: Recipe[] = rl;
