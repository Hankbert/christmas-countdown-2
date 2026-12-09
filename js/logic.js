// King James Version, public domain (eBible eng-kjv2006 wording).
// Verse strings are stored exactly so the card never paraphrases them.

export const TIME_ZONE = "America/Toronto";

export const TARGET_LOCAL = {
  year: 2026,
  month: 12,
  day: 17,
  hour: 16,
  minute: 30,
  second: 0,
};

export const VERSES = [
  {
    ref: "Isaiah 7:14",
    text: "Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.",
  },
  {
    ref: "Isaiah 9:2",
    text: "The people that walked in darkness have seen a great light: they that dwell in the land of the shadow of death, upon them hath the light shined.",
  },
  {
    ref: "Isaiah 9:6",
    text: "For unto us a child is born, unto us a son is given: and the government shall be upon his shoulder: and his name shall be called Wonderful, Counsellor, The mighty God, The everlasting Father, The Prince of Peace.",
  },
  {
    ref: "Micah 5:2",
    text: "But thou, Beth-lehem Ephratah, though thou be little among the thousands of Judah, yet out of thee shall he come forth unto me that is to be ruler in Israel; whose goings forth have been from of old, from everlasting.",
  },
  {
    ref: "Matthew 1:21",
    text: "And she shall bring forth a son, and thou shalt call his name JESUS: for he shall save his people from their sins.",
  },
  {
    ref: "Matthew 1:23",
    text: "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us.",
  },
  {
    ref: "Matthew 2:2",
    text: "Saying, Where is he that is born King of the Jews? for we have seen his star in the east, and are come to worship him.",
  },
  {
    ref: "Matthew 2:6",
    text: "And thou Bethlehem, in the land of Juda, art not the least among the princes of Juda: for out of thee shall come a Governor, that shall rule my people Israel.",
  },
  {
    ref: "Matthew 2:10",
    text: "When they saw the star, they rejoiced with exceeding great joy.",
  },
  {
    ref: "Matthew 2:11",
    text: "And when they were come into the house, they saw the young child with Mary his mother, and fell down, and worshipped him: and when they had opened their treasures, they presented unto him gifts; gold, and frankincense, and myrrh.",
  },
  {
    ref: "Luke 1:30",
    text: "And the angel said unto her, Fear not, Mary: for thou hast found favour with God.",
  },
  {
    ref: "Luke 1:31",
    text: "And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS.",
  },
  {
    ref: "Luke 1:33",
    text: "And he shall reign over the house of Jacob for ever; and of his kingdom there shall be no end.",
  },
  {
    ref: "Luke 2:6",
    text: "And so it was, that, while they were there, the days were accomplished that she should be delivered.",
  },
  {
    ref: "Luke 2:7",
    text: "And she brought forth her firstborn son, and wrapped him in swaddling clothes, and laid him in a manger; because there was no room for them in the inn.",
  },
  {
    ref: "Luke 2:8",
    text: "And there were in the same country shepherds abiding in the field, keeping watch over their flock by night.",
  },
  {
    ref: "Luke 2:9",
    text: "And, lo, the angel of the Lord came upon them, and the glory of the Lord shone round about them: and they were sore afraid.",
  },
  {
    ref: "Luke 2:10",
    text: "And the angel said unto them, Fear not: for, behold, I bring you good tidings of great joy, which shall be to all people.",
  },
  {
    ref: "Luke 2:11",
    text: "For unto you is born this day in the city of David a Saviour, which is Christ the Lord.",
  },
  {
    ref: "Luke 2:12",
    text: "And this shall be a sign unto you; Ye shall find the babe wrapped in swaddling clothes, lying in a manger.",
  },
  {
    ref: "Luke 2:14",
    text: "Glory to God in the highest, and on earth peace, good will toward men.",
  },
  {
    ref: "Luke 2:16",
    text: "And they came with haste, and found Mary, and Joseph, and the babe lying in a manger.",
  },
  {
    ref: "Luke 2:20",
    text: "And the shepherds returned, glorifying and praising God for all the things that they had heard and seen, as it was told unto them.",
  },
  {
    ref: "John 1:4",
    text: "In him was life; and the life was the light of men.",
  },
  {
    ref: "John 1:14",
    text: "And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.",
  },
  {
    ref: "Galatians 4:4",
    text: "But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,",
  },
];

export const DEFAULT_TINT = {
  snow: "#e7eef8",
  ambient: "#9aa6c4",
  hemiSky: "#2c365c",
  hemiGround: "#3e2c24",
  fill: "#ffd0a4",
  skyTop: "#1a2140",
  skyHorizon: "#e08a62",
  fall: 0.7,
  flake: 0.82,
  fog: null,
  fogDensity: 0.04,
  lamp: 1.15,
  label: "dusk",
};

function partMap(ms, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const out = {};
  for (const p of parts) {
    if (p.type !== "literal") out[p.type] = p.value;
  }
  if (out.hour === "24") out.hour = "00";
  return out;
}

// Offset such that UTC = local clock minus this value.
export function timeZoneOffsetMs(ms, timeZone) {
  const p = partMap(ms, timeZone);
  const asUtc = Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour),
    Number(p.minute),
    Number(p.second),
  );
  return asUtc - ms;
}

export function zonedLocalToUtcMs(local, timeZone = TIME_ZONE) {
  let utc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
  for (let i = 0; i < 4; i += 1) {
    const next = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second)
      - timeZoneOffsetMs(utc, timeZone);
    if (next === utc) break;
    utc = next;
  }
  return utc;
}

export const TARGET_MS = zonedLocalToUtcMs(TARGET_LOCAL, TIME_ZONE);

export function torontoDateKey(ms) {
  const p = partMap(ms, TIME_ZONE);
  return `${p.year}-${p.month}-${p.day}`;
}

export function verseForInstant(ms) {
  const dateKey = torontoDateKey(ms);
  const index = Number(dateKey.split("-").join("")) % VERSES.length;
  return { ...VERSES[index], index, dateKey };
}

export function describeCountdown(nowMs, targetMs = TARGET_MS) {
  const delta = targetMs - nowMs;
  if (delta <= 0) {
    return { off: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  let seconds = Math.floor(delta / 1000);
  const days = Math.floor(seconds / 86400);
  seconds -= days * 86400;
  const hours = Math.floor(seconds / 3600);
  seconds -= hours * 3600;
  const minutes = Math.floor(seconds / 60);
  seconds -= minutes * 60;
  return { off: false, days, hours, minutes, seconds };
}

function unit(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export function spokenCountdown(cd, verse) {
  const head = cd.off
    ? "You're off."
    : `${unit(cd.days, "day")}, ${unit(cd.hours, "hour")}, ${unit(cd.minutes, "minute")}.`;
  return `${head} ${verse.ref}. ${verse.text}`;
}

export function tintFromWeather(current) {
  const tint = { ...DEFAULT_TINT };
  if (!current || typeof current !== "object") return tint;
  const temp = Number(current.temperature_2m);
  const code = Number(current.weather_code);
  if (!Number.isFinite(temp) || !Number.isFinite(code)) return tint;

  if (temp <= -8) {
    tint.snow = "#e4eefc";
    tint.ambient = "#8ea0c4";
    tint.hemiSky = "#243056";
    tint.fill = "#d5e4ff";
    tint.skyTop = "#12182e";
    tint.skyHorizon = "#c47a6a";
    tint.label = "cold";
  } else if (temp >= 4) {
    tint.snow = "#f3e6d8";
    tint.ambient = "#c4b0a0";
    tint.hemiSky = "#4a3a48";
    tint.fill = "#ffd0b0";
    tint.skyTop = "#243056";
    tint.skyHorizon = "#e7a07a";
    tint.label = "mild";
  } else {
    tint.label = "cool";
  }

  if (code === 0) {
    tint.lamp = 0.95;
  } else if (code <= 3) {
    tint.lamp = 1.12;
    tint.skyTop = "#2a3148";
    tint.skyHorizon = "#c98a72";
    tint.label = `${tint.label}-cloud`;
  }

  if (code === 45 || code === 48) {
    tint.fog = "#8a8494";
    tint.fogDensity = 0.045;
    tint.flake = 0.45;
    tint.fall = 0.3;
    tint.lamp = 1.25;
    tint.snow = "#e4e4ec";
    tint.skyTop = "#6a7080";
    tint.skyHorizon = "#c4b4a8";
    tint.label = "fog";
  } else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    tint.snow = "#c5d0dc";
    tint.ambient = "#8a96a8";
    tint.fill = "#d5c8bc";
    tint.fall = 0.55;
    tint.flake = 0.7;
    tint.skyTop = "#1a2438";
    tint.skyHorizon = "#a87868";
    tint.label = "wet";
  } else if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    tint.snow = "#f7fbff";
    tint.fall = 1.05;
    tint.flake = 0.95;
    tint.skyTop = "#243044";
    tint.skyHorizon = "#d0c4bc";
    tint.label = "snow";
  } else if (code >= 95) {
    tint.snow = "#c8d0dc";
    tint.ambient = "#7a8498";
    tint.lamp = 1.3;
    tint.skyTop = "#10141f";
    tint.skyHorizon = "#6a5048";
    tint.label = "storm";
  }

  const clouds = Number(current.cloud_cover);
  if (Number.isFinite(clouds) && clouds > 85 && tint.label !== "fog") {
    tint.lamp *= 1.08;
  }
  return tint;
}

