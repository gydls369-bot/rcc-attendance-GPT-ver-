export const roles=['크루장','매니저','운영진','운영스태프','소모임운영진','후원회원','정회원','게스트'] as const;
export type Role=typeof roles[number];
export type Member={id:string,name:string,role:Role};
export type Status='예정'|'출석'|'지각'|'노쇼';
export type Event={id:string,title:string,date:string,start:string,location:string,attendees:string[]};
export const roster: [Role,string][] = [
['크루장','송제권'],
...('김운석 김조겸 김지안 박소현 이진광 정은지 정효인 조민혁 하종원').split(' ').map(n=>['운영진',n] as [Role,string]),
...('강재윤 김윤석 김채은 배정민 신하빈 이지원 조성준 허태성').split(' ').map(n=>['운영스태프',n] as [Role,string]),
...('김경환 김민기 장휘일').split(' ').map(n=>['소모임운영진',n] as [Role,string]),
...('고석진 김다정 김여진 김예슬 김정윤 김호윤 박지영 손원익 오원택 우경석 이종재 이진구 정진우 진영훈 최윤희').split(' ').map(n=>['후원회원',n] as [Role,string]),
...('강민주 강지수 고민성 고형철 곽민규 구태환 권민수 길수민 김남영 김민선 김성아 김수정 김영우 김재신 김재화 김정원 김종수 김지수 김지희 김진만 김형신 무개문 박민규 박윤범 박정호 박준우 박현서 박현용 박희정 서종석 설유내 송채훈 승우진 시승훈 안소은 양소이 양용석 양인수 여상엽 오영호 오요한 유한준 이상규 이석영 이성희 이승은 이용찬 이용환 이윤호 이재욱 이준혁 이준호 이진영 이충호 이호철 장제현 전서윤 전태익 정다영 정대진 정운갑 정흥진 조혜준 차민웅 최재명 최훈식 추형재 하승완 하예진 한상필 한승표 허승주 현정호 호미연 황우리마음').split(' ').map(n=>['정회원',n] as [Role,string])
];
export const initialMembers:Member[]=roster.map(([role,name],i)=>({id:`m${i+1}`,role,name}));
export function parseKakao(text:string){
 const dateMatch=text.match(/(20\d{2})[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})|(?<!\d)(\d{1,2})[./월]\s*(\d{1,2})일?/);
 const date=dateMatch?(dateMatch[1]?`${dateMatch[1]}-${String(dateMatch[2]).padStart(2,'0')}-${String(dateMatch[3]).padStart(2,'0')}`:`${new Date().getFullYear()}-${String(dateMatch[4]).padStart(2,'0')}-${String(dateMatch[5]).padStart(2,'0')}`):'';
 const timeMatch=text.match(/(오전|오후)?\s*(\d{1,2})(?::(\d{2})|시(?:\s*(\d{1,2})분?)?)/);
 let hour=timeMatch?Number(timeMatch[2]):19; if(timeMatch?.[1]==='오후'&&hour<12)hour+=12;if(timeMatch?.[1]==='오전'&&hour===12)hour=0;
 const start=`${String(hour).padStart(2,'0')}:${timeMatch?.[3]??timeMatch?.[4]??'00'}`;
 const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const names:string[]=[], stopwords=new Set(['새로','친구','가능','불가','참석','참여','신청','모집','마감','장소','주소','일시','공지','안내','확인','부탁','감사','드려요','요일','시간','정기','러닝','운동','일요일','월요일','화요일','수요일','목요일','금요일','토요일','오늘','내일','이번','다음','셋째','아침','정모','모임','오전','오후','집결','회비','준비물','문의','삭제','추가','명단','인원','행사','운영진','운영','스태프','크루장','매니저','소모임','후원회원','정회원','게스트','걷기조','속도']);
 for(const rawLine of lines){
  const normalized=rawLine.replace(/^\s*[-—–*•⭐🏃🏻‍♀️🏃🏻🏃🥇🥈🥉👣💌✅☑️🙏]+\s*/u,'').trim();
  if(normalized.length>100||/^(?:장소|주소|일시|시간)\s*[:：]/.test(normalized)||/참석\s*명단|http/i.test(normalized))continue;
  if(/^[★☆].*(?:정모|러닝|모임|운동)/.test(normalized)||/정기\s*(?:러닝|운동)|정모/.test(normalized))continue;
  if(/(?:안내|부탁|감사|드립니다|부탁드|문의해)/.test(normalized))continue;
  const line=normalized
   .replace(/^\s*[-—–*•⭐🏃🏻‍♀️🏃🏻🏃🥇🥈🥉👣💌✅☑️🙏]+\s*/u,'')
   .replace(/^\d{1,2}\s*[.)]?\s*/,'')
   .replace(/속도\s*[:：]?\s*[\d~\-–]+/g,' ')
   .replace(/\d+\s*조/g,' ')
   .replace(/운영\s*스태프|운영진|크루장|매니저|소모임운영진|후원회원|정회원|게스트|걷기조/g,' ')
   .replace(/\[[^\]]*\]/g,match=>/\[[가-힣]{2,5}\]/.test(match)?match.slice(1,-1):' ')
   .replace(/[님📸✅☑️]/gu,' ');
  const candidates=line.match(/[가-힣]{2,5}/g)??[];
  for(const name of candidates) if(!stopwords.has(name)&&!names.includes(name))names.push(name);
 }
 const place=text.match(/(?:장소|집결)\s*[:：]\s*([^\n]+)/)?.[1]?.trim()??'';
 const title=lines.find(s=>s.length>=3&&s.length<=40&&/런|크루|운동|러닝|정모|모임/.test(s)&&!/(?:일시|장소|참석\s*명단)/.test(s))?.replace(/[★☆]/g,'').trim()??'RCC 정기 러닝';
 return {title,date,start,location:place,names};
}
