// 屋台の種類 → ミニゲームの対応表。屋台を増やすときは、ここにゲームを1つ足す。
import shateki from './shateki.js';
import wanage from './wanage.js';
import yoyo from './yoyo.js';
import kingyo from './kingyo.js';
import katanuki from './katanuki.js';
import kantaoshi from './kantaoshi.js';
import taiko from './taiko.js';
import smartball from './smartball.js';
import fusen from './fusen.js';
import kujibiki from './kujibiki.js';

export const GAMES = { shateki, wanage, yoyo, kingyo, katanuki, kantaoshi, taiko, smartball, fusen, kujibiki };
