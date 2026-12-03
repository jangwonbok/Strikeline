import { YARD_MAP } from './yard.js';
import { RANGE_MAP } from './range.js';
import { WAREHOUSE_MAP } from './warehouse.js';

export const MAPS = { warehouse: WAREHOUSE_MAP, yard: YARD_MAP, range: RANGE_MAP };
export const BATTLE_MAPS = ['warehouse', 'yard'];

export const MODES = {
  tdm: { id: 'tdm', name: '팀 데스매치', short: 'TDM', team: true, desc: '목표 킬 수를 먼저 채우는 팀이 승리' },
  ffa: { id: 'ffa', name: '개인전', short: 'FFA', team: false, desc: '목표 킬 수를 먼저 채우는 사람이 승리' },
  range: { id: 'range', name: '훈련장', short: 'RANGE', team: false, desc: '사격·이동 연습' },
};
