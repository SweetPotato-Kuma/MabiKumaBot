import { linkButton, row } from "./ui.js";

// 디스코드 메시지 한 통은 2000자까지라 길어지면 나눠 보낸다. 카드는 한 통에 10장까지다.
const MAX_LENGTH = 1900;
const MAX_EMBEDS = 10;
const ACCENT = 0x9e3563;

export const won = (value) => Number(value).toLocaleString("ko-KR");

const seconds = (ms) => Math.floor(ms / 1000);

/** 디스코드가 "3분 전"처럼 상대 시각으로 그려 주는 표기. */
export const relativeTime = (ms) => `<t:${seconds(ms)}:R>`;

/** 머리말, 줄 목록, 꼬리말(없으면 빈 글)을 길이에 맞게 여러 통으로 나눈다. 줄은 쪼개지 않는다. */
export function chunkMessages(header, lines, footer) {
  const room = MAX_LENGTH - header.length - footer.length - 2;
  const chunks = [];
  let current = [];
  let length = 0;
  for (const line of lines) {
    if (current.length > 0 && length + line.length + 1 > room) {
      chunks.push(current);
      current = [];
      length = 0;
    }
    current.push(line);
    length += line.length + 1;
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks.map((part) => [header, ...part, ...(footer ? [footer] : [])].join("\n"));
}

/** 이름을 누르면 사이트가 열리게 한다. 주소를 <>로 감싸 디스코드가 미리보기를 붙이지 않게 한다. */
const siteLink = (label, url) => (url ? `[${label}](<${url}>)` : label);

/** 아르바이트 이름에서 괄호 속 위치를 떼고 사이트로 잇는다. */
export const siteLabel = ({ label, url }) => siteLink(label.replace(/\([^)]*\)$/, ""), url);

/** 추천 보상 "낙지 30개". 여럿을 섞으면 나머지는 가짓수만 적는다. */
export const pickText = ({ name, count, others }) =>
  `${name} ${won(count)}개${others > 0 ? ` 외 ${others}종` : ""}`;

const pickLine = ({ pick }) => (pick ? `\n　추천: ${pickText(pick)}, 약 ${won(pick.gold)}골드` : "");

/** 보고 알림. 항목마다 가장 비싸게 팔리는 보상을 붙이고, 마지막 통에 사이트로 가는 단추를 단다. */
export function arbeitMessages(alert) {
  const messages = alert.digest
    ? chunkMessages(
        "**아르바이트 보고 가능**",
        alert.entries.map((entry) => `• ${siteLink(entry.label, entry.url)}${pickLine(entry)}`),
        "",
      )
    : alert.entries.map(
        (entry) => `**${siteLink(entry.label, entry.url)}** 아르바이트를 보고할 수 있습니다.${pickLine(entry)}`,
      );
  const components = alert.compareUrl ? [row(linkButton("보상 전체 비교", alert.compareUrl))] : [];
  return messages.map((content, index) => ({
    content,
    ...(components.length > 0 && index === messages.length - 1 ? { components } : {}),
  }));
}

/**
 * 새 매물이 올라온 저장 검색 하나의 카드. 제목 줄 앞에 아이콘을 작게 붙이고, 누르면 사이트에서 같은 검색이 열린다.
 * 새 매물은 싼 순으로 다섯 개까지 적고 나머지는 개수만 적는다.
 */
export function searchAlertCard(search) {
  const items = search.items.slice(0, 5).flatMap((item, index) => {
    const count = item.count > 1 ? ` ×${won(item.count)}` : "";
    const head = `**${index + 1}.** ${won(item.price)} ${item.name}${count}`;
    return item.notes?.length > 0 ? [head, `　${item.notes.join(" / ")}`] : [head];
  });
  const rest = search.newCount - Math.min(search.items.length, 5);
  return {
    author: {
      name: `${search.name} · 새 매물 ${won(search.newCount)}개`.slice(0, 256),
      url: search.url,
      ...(search.icon ? { icon_url: search.icon } : {}),
    },
    color: ACCENT,
    description: [
      ...(search.conditions?.length > 0 ? [`-# ${search.conditions.join(", ")}`] : []),
      ...items,
      ...(rest > 0 ? [`외 ${won(rest)}개`] : []),
    ]
      .join("\n")
      .slice(0, 4000),
    footer: { text: "넥슨 경매장 기준" },
    timestamp: new Date(search.checkedAt).toISOString(),
  };
}

/** 저장 검색 알림. 묶어 받으면 한 통에 카드 10장까지, 아니면 검색마다 한 통이다. */
export function searchAlertMessages(alert) {
  const cards = alert.searches.map(searchAlertCard);
  if (!alert.digest) return cards.map((card) => ({ embeds: [card] }));
  const messages = [];
  for (let i = 0; i < cards.length; i += MAX_EMBEDS) messages.push({ embeds: cards.slice(i, i + MAX_EMBEDS) });
  return messages;
}
