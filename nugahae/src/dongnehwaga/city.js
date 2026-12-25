// 전국의 시·군. 서울, 광역시, 세종은 하나로 묶는다. [주소 이름, 표시 이름, 위도, 경도]. 위치는 가까운 순서를 정하는 데만 쓰는 어림값이다
const LIST = {
  수도권: 'seoul 서울 37.57 126.98|incheon 인천 37.46 126.71|suwon 수원 37.26 127.03|seongnam 성남 37.42 127.13|uijeongbu 의정부 37.74 127.03|anyang 안양 37.39 126.96|bucheon 부천 37.50 126.77|gwangmyeong 광명 37.48 126.86|pyeongtaek 평택 36.99 127.11|dongducheon 동두천 37.90 127.06|ansan 안산 37.32 126.83|goyang 고양 37.66 126.83|gwacheon 과천 37.43 126.99|guri 구리 37.59 127.13|namyangju 남양주 37.64 127.22|osan 오산 37.15 127.08|siheung 시흥 37.38 126.80|gunpo 군포 37.36 126.94|uiwang 의왕 37.34 126.97|hanam 하남 37.54 127.21|yongin 용인 37.24 127.18|paju 파주 37.76 126.78|icheon 이천 37.27 127.44|anseong 안성 37.01 127.28|gimpo 김포 37.62 126.72|hwaseong 화성 37.20 126.83|gwangju-gg 광주(경기) 37.43 127.26|yangju 양주 37.79 127.05|pocheon 포천 37.89 127.20|yeoju 여주 37.30 127.64|yeoncheon 연천 38.10 127.07|gapyeong 가평 37.83 127.51|yangpyeong 양평 37.49 127.49',
  강원: 'chuncheon 춘천 37.88 127.73|wonju 원주 37.34 127.92|gangneung 강릉 37.75 128.88|donghae 동해 37.52 129.11|taebaek 태백 37.16 128.99|sokcho 속초 38.21 128.59|samcheok 삼척 37.45 129.17|hongcheon 홍천 37.70 127.89|hoengseong 횡성 37.49 127.98|yeongwol 영월 37.18 128.46|pyeongchang 평창 37.37 128.39|jeongseon 정선 37.38 128.66|cheorwon 철원 38.15 127.31|hwacheon 화천 38.11 127.71|yanggu 양구 38.11 127.99|inje 인제 38.07 128.17|goseong-gw 고성(강원) 38.38 128.47|yangyang 양양 38.08 128.62',
  충청: 'chungju 충주 36.99 127.93|cheongju 청주 36.64 127.49|jecheon 제천 37.13 128.19|boeun 보은 36.49 127.73|okcheon 옥천 36.31 127.57|yeongdong 영동 36.17 127.78|jeungpyeong 증평 36.79 127.58|jincheon 진천 36.86 127.44|goesan 괴산 36.82 127.79|eumseong 음성 36.94 127.69|danyang 단양 36.98 128.37|daejeon 대전 36.35 127.38|sejong 세종 36.48 127.29|cheonan 천안 36.82 127.11|gongju 공주 36.45 127.12|boryeong 보령 36.33 126.61|asan 아산 36.79 127.00|seosan 서산 36.78 126.45|nonsan 논산 36.19 127.10|gyeryong 계룡 36.27 127.25|dangjin 당진 36.89 126.65|geumsan 금산 36.11 127.49|buyeo 부여 36.28 126.91|seocheon 서천 36.08 126.69|cheongyang 청양 36.46 126.80|hongseong 홍성 36.60 126.66|yesan 예산 36.68 126.84|taean 태안 36.75 126.30',
  전라: 'jeonju 전주 35.82 127.15|gunsan 군산 35.97 126.74|iksan 익산 35.95 126.96|jeongeup 정읍 35.57 126.86|namwon 남원 35.42 127.39|gimje 김제 35.80 126.88|wanju 완주 35.90 127.16|jinan 진안 35.79 127.42|muju 무주 36.01 127.66|jangsu 장수 35.65 127.52|imsil 임실 35.62 127.29|sunchang 순창 35.37 127.14|gochang 고창 35.44 126.70|buan 부안 35.73 126.73|gwangju 광주 35.16 126.85|mokpo 목포 34.81 126.39|yeosu 여수 34.76 127.66|suncheon 순천 34.95 127.49|naju 나주 35.02 126.71|gwangyang 광양 34.94 127.70|damyang 담양 35.32 126.99|gokseong 곡성 35.28 127.29|gurye 구례 35.20 127.46|goheung 고흥 34.61 127.28|boseong 보성 34.77 127.08|hwasun 화순 35.06 126.99|jangheung 장흥 34.68 126.91|gangjin 강진 34.64 126.77|haenam 해남 34.57 126.60|yeongam 영암 34.80 126.70|muan 무안 34.99 126.48|hampyeong 함평 35.07 126.52|yeonggwang 영광 35.28 126.51|jangseong 장성 35.30 126.78|wando 완도 34.31 126.76|jindo 진도 34.49 126.26|sinan 신안 34.83 126.11',
  경상: 'busan 부산 35.18 129.08|daegu 대구 35.87 128.60|ulsan 울산 35.54 129.31|pohang 포항 36.02 129.34|gyeongju 경주 35.86 129.22|gimcheon 김천 36.14 128.11|andong 안동 36.57 128.73|gumi 구미 36.12 128.34|yeongju 영주 36.81 128.62|yeongcheon 영천 35.97 128.94|sangju 상주 36.41 128.16|mungyeong 문경 36.59 128.19|gyeongsan 경산 35.83 128.74|uiseong 의성 36.35 128.70|cheongsong 청송 36.44 129.06|yeongyang 영양 36.67 129.11|yeongdeok 영덕 36.42 129.37|cheongdo 청도 35.65 128.73|goryeong 고령 35.73 128.26|seongju 성주 35.92 128.28|chilgok 칠곡 35.99 128.40|yecheon 예천 36.66 128.45|bonghwa 봉화 36.89 128.73|uljin 울진 36.99 129.40|ulleung 울릉 37.48 130.91|changwon 창원 35.23 128.68|jinju 진주 35.18 128.11|tongyeong 통영 34.85 128.43|sacheon 사천 35.00 128.06|gimhae 김해 35.23 128.89|miryang 밀양 35.50 128.75|geoje 거제 34.88 128.62|yangsan 양산 35.34 129.04|uiryeong 의령 35.32 128.26|haman 함안 35.27 128.41|changnyeong 창녕 35.54 128.49|goseong-gn 고성(경남) 34.97 128.32|namhae 남해 34.84 127.89|hadong 하동 35.07 127.75|sancheong 산청 35.42 127.87|hamyang 함양 35.52 127.73|geochang 거창 35.69 127.91|hapcheon 합천 35.57 128.17',
  제주: 'jeju 제주 33.50 126.53|seogwipo 서귀포 33.25 126.56',
};
export const CITIES = Object.fromEntries(Object.entries(LIST).flatMap(([area, t]) => t.split('|').map((x) => { const [k, n, a, b] = x.split(' '); return [k, { n, area, word: n.replace(/\(.*/, ''), at: [+a, +b] }]; })));
export const AREAS = Object.keys(LIST);
// 열려 있는 지역. 승인된 작가 수와 상관없이 늘 보인다
CITIES.chungju.stage = 'open';
// true로 바꾸면 전국 어디서나 가입을 받는다. 그 지역에 승인된 작가가 CITY_MIN명이 되는 순간 저절로 열린다.
// false일 때는 위처럼 stage: 'soon'을 적은 지역만 가입을 받는다
export const NATION = true;
export const CITY_MIN = 5;
const far = (a, b) => (a[0] - b[0]) ** 2 + ((a[1] - b[1]) * 0.8) ** 2;
export const byNear = (home, l) => [...l].sort((x, y) => far(CITIES[home].at, CITIES[x].at) - far(CITIES[home].at, CITIES[y].at));
// 주소에서 시·군을 찾는다. 도 이름이 없거나, 줄여 쓰거나, 붙여 써도 된다. 2026년 7월에 생긴 전남광주통합특별시도 읽는다.
// 이름이 같은 곳(광주, 고성)은 도 이름과 뒤에 오는 구·읍·면으로 가리고, 그래도 모르면 둘 다 돌려준다(화면에서 고르게 한다)
const PROV = /^(전남광주통합특별시|전남광주특별시|강원특별자치도|전북특별자치도|제주특별자치도|경기도|강원도|충청북도|충청남도|전라북도|전라남도|경상북도|경상남도|제주도|경기|강원|충북|충남|전북|전남|경북|경남|제주(?=제주|서귀포))(?=[가-힣])/;
const METRO = /^(서울|부산|대구|인천|대전|울산|광주)(특별시|광역시|시)?(?=[가-힣]{1,4}[구군](\s|$))/;
// 시·군 이름처럼 부르는 곳
const ALSO = { 강화: 'incheon', 옹진: 'incheon', 기장: 'busan', 달성: 'daegu', 군위: 'daegu', 울주: 'ulsan', 마산: 'changwon', 진해: 'changwon' };
const SUFFIX = '(특별자치시|특별시|광역시|시|군)';
const GLUED = new RegExp(`^((?:${[...new Set(Object.values(CITIES).map((c) => c.word)), ...Object.keys(ALSO)].join('|')})${SUFFIX.replace('(', '(?:')})([가-힣].*)$`);
const cityIn = (x) => {
  const m = x.replace(new RegExp(`${SUFFIX}$`), ''), l = Object.keys(CITIES).filter((k) => CITIES[k].word === x || CITIES[k].word === m);
  if (l.length) return l; if (ALSO[x] || ALSO[m]) return [ALSO[x] || ALSO[m]];
  const a = Object.keys(ALSO).find((w) => new RegExp(`^${w}(시|군|구|합포|회원)[가-힣]?`).test(x)); return a ? [ALSO[a]] : [];
};
const readAddr = (addr) => {
  let s = String(addr ?? '').replace(/[()[\],]/g, ' ').trim().replace(/^(대한민국|한국)\s+/, '').replace(/^\d{5}\s+/, ''), prov = '', whole = false;
  const head = /^(\S+)(\s|$)/.exec(s)?.[1] || '', alone = /^(전남광주통합특별시|전남광주특별시|강원특별자치도|전북특별자치도|제주특별자치도|제주도|경기도?|강원도?|충청북도|충청남도|전라북도|전라남도|경상북도|경상남도|충북|충남|전북|전남|경북|경남)$/.test(head);
  if (alone) { prov = head; s = s.slice(head.length).trim(); } else { const m = PROV.exec(s); if (m) { prov = m[1]; s = s.slice(m[1].length).trim(); } }
  if (/^전남광주/.test(prov)) whole = true;
  s = s.replace(METRO, (m) => `${m} `);
  // 붙여 쓴 "충주시연수동"을 띄운다
  const t = s.split(/\s+/).filter(Boolean).flatMap((x, i) => { const m = i < 4 && GLUED.exec(x); return m ? [m[1], m[2]] : [x]; }); let hit = [], at = -1;
  for (let i = 0; i < Math.min(4, t.length); i++) { const l = cityIn(t[i]); if (l.length) { hit = l; at = i; break; } }
  if (whole && (at < 0 || at > 1) && /^(동구|서구|남구|북구|광산구)/.test(t[0] || '')) { hit = ['gwangju']; at = -1; }
  if (/^제주/.test(prov) && !hit.length) hit = ['jeju'];
  if (hit[0] === 'jeju' && /^서귀포/.test(t[at + 1] || '')) { hit = ['seogwipo']; at++; }
  const after = t.slice(at + 1), next = after[0] || '', only = (k) => (hit.includes(k) ? [k] : hit);
  if (hit.includes('gwangju') && hit.length > 1) hit = /^경기/.test(prov) ? only('gwangju-gg') : whole || /전남|전라남/.test(prov) || /^광주광역시/.test(t[at]) || /^(동구|서구|남구|북구|광산구)/.test(next) ? only('gwangju') : /(읍|면)$/.test(next) ? only('gwangju-gg') : hit;
  if (hit.includes('goseong-gw') && hit.length > 1) hit = /^강원/.test(prov) || /^(간성|거진|현내|죽왕|토성)/.test(next) ? only('goseong-gw') : /^경(남|상남)/.test(prov) || /^(고성읍|삼산|하일|하이|상리|대가|영현|영오|개천|구만|회화|마암|동해|거류)/.test(next) ? only('goseong-gn') : hit;
  return { hit, after: at < 0 && !hit.length ? t : after };
};
export const citiesIn = (addr) => readAddr(addr).hit;
// 구매자에게 보일 동네: 읍·면·동, 없으면 구. 도로 이름만 있는 주소면 비워 두고 시·군만 보여준다
export const townIn = (addr) => {
  const { after } = readAddr(addr), l = after.map((x) => /^([가-힣][가-힣0-9·.]*?(?:읍|면|동|가))(?=[\d-]|$)/.exec(x)?.[1]).filter((x) => x && x.length > 1 && !/^[가나다라마바]동$|상가$/.test(x));
  return (l[0] || after.map((x) => /^([가-힣]+구)$/.exec(x)?.[1]).find(Boolean) || '').slice(0, 12);
};
