import { erinClock, formatErinClock } from "./erin.js";
import { pickText, relativeTime, siteLabel } from "./format.js";
import { PRIMARY, SECONDARY, button, deferred, linkButton, menuButton, row, userIdOf, view, won } from "./ui.js";

/**
 * 아르바이트 추천. 지금 모집 중인 것 가운데 보상이 가장 비싸게 팔리는 다섯 개를 보여 준다.
 * 계산은 사이트 Worker 가 한다. 고른 등급은 동의한 사용자의 설정에 기억해 보고 알림의 추천에도 쓴다.
 */

const LEVELS = ["초급", "중급", "고급"];
const DEFAULT_LEVEL = "고급";
const levelOf = (value) => (LEVELS.includes(value) ? value : DEFAULT_LEVEL);

export function picksView(result, now) {
  const clock = formatErinClock(erinClock(now));
  const lines = [`**지금 받을 만한 아르바이트** (에린 ${clock}, ${result.level} ${won(result.points)}점)`];
  if (result.picks.length > 0) {
    lines.push(
      ...result.picks.map(
        (pick, index) => `**${index + 1}.** ${siteLabel(pick)}: **${won(pick.gold)}** ${pickText(pick)}`,
      ),
    );
  } else if (result.open > 0) {
    lines.push("지금은 보상 시세를 읽지 못했습니다.");
  } else {
    lines.push(`지금 모집 중인 아르바이트가 없습니다. 다음 모집 ${relativeTime(result.nextOpenAt)}`);
  }
  return view(lines.join("\n"), [
    row(
      ...LEVELS.map((level, index) =>
        button(`r:l:${index}`, level, level === result.level ? PRIMARY : SECONDARY),
      ),
    ),
    row(
      button(`r:r:${LEVELS.indexOf(result.level)}`, "새로고침"),
      linkButton("사이트에서 모두 보기", result.url),
      menuButton(),
    ),
  ]);
}

/** 등급을 주지 않으면 기억해 둔 등급으로 연다. */
export async function openPicks(env, uid, now, level) {
  const chosen = level ?? (await env.SITE.getUser(uid).catch(() => null))?.settings?.arbeitLevel;
  return picksView(await env.SITE.arbeitPicks(levelOf(chosen)), now);
}

/** 추천 화면의 단추(r:). 등급 고르기(r:l:번호)와 새로고침(r:r:번호). */
export async function picksComponent(env, interaction, act, rest, now) {
  const level = LEVELS[Number(rest)];
  if (!level || (act !== "l" && act !== "r")) return null;
  const uid = userIdOf(interaction);
  return deferred("update", async () => {
    if (act === "l" && (await env.SITE.getUser(uid).catch(() => null))) {
      await env.SITE.updateSettings(uid, { arbeitLevel: level }).catch(() => null);
    }
    return openPicks(env, uid, now, level);
  });
}
