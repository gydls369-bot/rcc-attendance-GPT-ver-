import { describe, expect, it } from 'vitest';
import { initialMembers, parseKakao, roles } from '../src/data';

describe('초기 회원 데이터', () => {
  it('요청한 111명의 회원을 중복 없이 등록하고 매니저 역할은 비워 둔다', () => {
    expect(initialMembers).toHaveLength(111);
    expect(new Set(initialMembers.map(m => m.name)).size).toBe(111);
    expect(initialMembers.filter(m => m.role === '매니저')).toHaveLength(0);
  });
  it('회원 분류 우선순위를 정의한 순서로 유지한다', () => {
    expect(roles).toEqual(['크루장','매니저','운영진','운영스태프','소모임운영진','후원회원','정회원','게스트']);
  });
});

describe('카카오톡 명단 분석', () => {
  it('날짜, 오후 시간, 장소, 참석자 이름을 추출하고 안내 문구는 제외한다', () => {
    const result = parseKakao('12월 20일 일요일 오후 7시\n서울숲 정기 러닝\n장소: 서울숲 가족마당\n\n송제권\n김운석\n새로 온 친구\n참석 신청 부탁드립니다');
    expect(result.date.endsWith('-12-20')).toBe(true);
    expect(result.start).toBe('19:00');
    expect(result.location).toBe('서울숲 가족마당');
    expect(result.names).toEqual(['송제권','김운석']);
  });
  it('24시간 시간 표현도 인식한다', () => {
    expect(parseKakao('2026.12.20\n정기 러닝\n19:00\n송제권').start).toBe('19:00');
  });
  it('이름 후보는 중복 제거한다', () => {
    expect(parseKakao('송제권\n송제권\n김운석').names).toEqual(['송제권','김운석']);
  });
  it('운영진·스태프·조별 참석 명단에서 이름을 추출하고 역할과 행사 안내는 제외한다', () => {
    const text=`★ 12월 셋째 주 아침 정모 ★
- 장소 : 용산 국립중앙박물관 이디야앞
- 주소 : 서울 용산구 서빙고로 137
- 일시 : 12/15 (화) 아침 6시 50분

— 참석 명단 —
🏃🏻 크루장 [송제권] | 매니저 [정은지]

⭐ 운영진
01. 조민혁, 김지안, 하종원
04. 김운석,이진광, 정효인
07. 박소현

🏃운영 스태프
01. 허태성 [📸], 조성준, 김채은
04. 김수정, 김윤석, 배정민

🥇 1조 [속도 : 430~600]
01. 오요한 양용석, 박정호
04. 이재욱,이성희, 박현용
07. 고민성, 김정원

🥈 2조 [속도 : 600~750]
01. 박현서 장휘일 이석영
04. 김민선 장제현 추형재
07. 양인수 이용환 황우리마음
10. 김진만 이진영 최훈식
11. 호미연 한상필 정진우
13 허승주

🥉 3조 [속도 : 750~900]
01. 현정호 강민주 강지수
04. 곽민규, 김재신, 이상규

👣 4조 걷기조
01. 이종재, 이충호

💌 게스트
01. 강현호 박래원 이동혁`;
    const result=parseKakao(text);
    expect(result.title).toContain('12월 셋째 주 아침 정모');
    expect(result.date.endsWith('-12-15')).toBe(true);
    expect(result.start).toBe('06:50');
    expect(result.location).toBe('용산 국립중앙박물관 이디야앞');
    expect(result.names).toHaveLength(50);
    expect(result.names).toContain('황우리마음');
    expect(result.names).toContain('강현호');
    expect(result.names).not.toContain('운영진');
    expect(result.names).not.toContain('속도');
  });
});
