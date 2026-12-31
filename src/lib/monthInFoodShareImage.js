/**
 * The Month in Food picture for sharing to texts and social (Andre 2026-10-30): 1080×1350, drawn in
 * the browser from the public report, so it holds only what the public link shows.
 */

const FOREST = "#16302A";
const CREAM = "#F7F2E7";
const AMBER = "#DE9E33";
const SOFT = "#5B5548";
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";

function fitted(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** The counts anyone with the link may see; ones the month has nothing for are left out. */
export function publicStats(stats = {}) {
  return [
    [stats.shared_meals, "Shared meals"],
    [stats.dining_companions, "Dining companions"],
    [stats.new_connects, "New Connects"],
    [stats.meals, "Total meals"],
    [stats.restaurants, "Restaurants"],
    [stats.new_restaurants, "New restaurants"],
    [stats.home_meals, "@home meals"],
  ].filter(([value]) => Number(value) > 0);
}

export function drawMonthInFoodImage(canvas, report) {
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  const margin = 90;
  const width = canvas.width - margin * 2;

  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = SOFT;
  ctx.font = `600 38px ${SANS}`;
  ctx.fillText(report.month_label, margin, 150);

  ctx.fillStyle = FOREST;
  ctx.font = `600 84px ${SERIF}`;
  ctx.fillText(fitted(ctx, `${report.subject.display_name}'s`, width), margin, 260);
  ctx.fillText("month in", margin, 355);
  const monthIn = ctx.measureText("month in ").width;
  ctx.fillStyle = AMBER;
  ctx.font = `italic 600 84px ${SERIF}`;
  ctx.fillText("food", margin + monthIn, 355);

  // Two rows of three at most.
  const stats = publicStats(report.stats).slice(0, 6);
  stats.forEach(([value, label], i) => {
    const x = margin + ((i % 3) * width) / 3;
    const y = 490 + Math.floor(i / 3) * 150;
    ctx.fillStyle = FOREST;
    ctx.font = `600 84px ${SERIF}`;
    ctx.fillText(String(value), x, y);
    ctx.fillStyle = SOFT;
    ctx.font = `500 28px ${SANS}`;
    ctx.fillText(label, x, y + 45);
  });

  const list = report.top_dishes.length ? report.top_dishes : report.restaurants.map((r) => r.name);
  const listTop = stats.length > 3 ? 790 : stats.length ? 660 : 500;
  if (list.length) {
    ctx.fillStyle = FOREST;
    ctx.font = `600 44px ${SERIF}`;
    ctx.fillText(report.top_dishes.length ? "Top dishes" : "Restaurants", margin, listTop);
    ctx.font = `500 38px ${SANS}`;
    list.slice(0, 5).forEach((name, i) => ctx.fillText(fitted(ctx, name, width), margin, listTop + 68 + i * 58));
  }

  ctx.fillStyle = FOREST;
  ctx.fillRect(0, canvas.height - 200, canvas.width, 200);
  ctx.fillStyle = AMBER;
  ctx.font = `italic 600 60px ${SERIF}`;
  ctx.fillText("Menuply", margin, canvas.height - 112);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `500 32px ${SANS}`;
  ctx.fillText("Great food. Good people. Better together.", margin, canvas.height - 62);
}

/** Shares the picture where the device can, else downloads it. */
export async function shareMonthInFoodImage(report) {
  const canvas = document.createElement("canvas");
  drawMonthInFoodImage(canvas, report);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Couldn't make the picture");
  const name = `month-in-food-${report.ym}.png`;
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: "My Month in Food on Menuply", url: window.location.href });
    return "shared";
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
  return "saved";
}
