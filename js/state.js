/* 三國立志傳 狀態模型。面板本地保存，玩家訊息只附本回合需要的摘要。 */
window.SGState = (function () {
  var SKILLS = ['武藝','統率','智謀','政治','魅力','辯才','醫術','商才','騎術','弓術','文學','琴藝'];
  var ORIGINS = {
    '鄉勇':     { skills: { '武藝': 35, '統率': 20, '騎術': 20 } },
    '寒門士子': { skills: { '智謀': 35, '辯才': 25, '文學': 30 } },
    '商家子弟': { skills: { '商才': 35, '魅力': 20, '政治': 15 }, money: 400 },
    '遊俠':     { skills: { '武藝': 30, '魅力': 30, '弓術': 20 } }
  };
  function initial(opts) {
    opts = opts || {};
    var skills = {};
    SKILLS.forEach(function (s) { skills[s] = 10; });
    var origin = ORIGINS[opts.origin] || ORIGINS['鄉勇'];
    Object.keys(origin.skills).forEach(function (s) { skills[s] = origin.skills[s]; });
    return {
      version: 1,
      date: { year: 184, month: 1, xun: 1 },
      player: {
        name: opts.name || '', zi: opts.zi || '', age: opts.age || 18,
        birthplace: opts.birthplace || '豫州', origin: opts.origin || '鄉勇',
        status: '白身', lord: null, office: null,
        money: origin.money || 120, fame: 5, merit: 0,
        skills: skills, health: 100, ap: 3
      },
      relations: seedRelations(opts.birthplace || '豫州'),
      quests: [],      /* 進行中委託 {id,type,stage,stages,difficulty,rewardMoney,rewardFame,deadlineXun} */
      questBoard: [],  /* 委託板（面板生成，AI 接取時套故事） */
      factions: [],    /* {name, lord, territories, relation} */
      chronicle: [],   /* {year, events[]} */
      items: [],
      family: { spouse: null, children: [] }
    };
  }
  /* 出生地種子人物：玩家一開始聽過名字、可能遇見的人，好感 0。 */
  var SEEDS = {
    '豫州': [['荀彧','潁川'],['郭嘉','潁川陽翟'],['陳宮','東郡']],
    '冀州': [['袁紹','渤海'],['田豐','鉅鹿'],['沮授','廣平']],
    '徐州': [['陶謙','徐州'],['糜竺','東海'],['陳登','下邳']],
    '荊州': [['劉表','襄陽'],['黃忠','南陽'],['蔡邕','陳留（客居）']],
    '益州': [['劉焉','成都'],['張魯','漢中'],['嚴顏','巴郡']],
    '涼州': [['馬騰','武威'],['董卓','隴西'],['賈詡','武威姑臧']],
    '幽州': [['公孫瓚','北平'],['劉備','涿郡'],['趙雲','常山']],
    '揚州': [['孫堅','吳郡'],['太史慈','東萊（客居）'],['周瑜','廬江舒縣']]
  };
  function seedRelations(birthplace) {
    return (SEEDS[birthplace] || SEEDS['豫州']).map(function (x) {
      return { name: x[0], affinity: 0, tags: [], where: x[1], plan: '', lastMeet: '尚未結識' };
    });
  }
  /* 附在玩家訊息的面板資料摘要：只帶本回合需要的部分，避免 token 膨脹與劇透。 */
  function summary(state, focusNames) {
    var rel = state.relations.filter(function (r) {
      return !focusNames || focusNames.indexOf(r.name) >= 0;
    });
    return {
      date: state.date,
      player: {
        name: state.player.name, age: state.player.age,
        status: state.player.status, lord: state.player.lord,
        fame: state.player.fame, skills: state.player.skills
      },
      relations: rel
    };
  }
  return { SKILLS: SKILLS, ORIGINS: ORIGINS, initial: initial, summary: summary };
})();
