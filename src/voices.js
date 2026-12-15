// [spoken line, offset, duration] in seconds. Each clip has a short silent
// lead-in and a separate gap before the next line in the single audio file.
export const lines = [
  ["Christus canis!", 0.0, 1.2737],
  ["Deus canis!", 1.407, 1.3002],
  ["Deus te damnet!", 2.8406, 1.4619],
  ["Deus porcus!", 4.4359, 1.1502],
  ["Deus merdae!", 5.7195, 1.9889],
  ["Christus porcus!", 7.8417, 1.4075],
  ["Christus merdae!", 9.3825, 1.3237],
  ["Futuatur Deus!", 10.8395, 1.5333],
  ["Futuatur Christus!", 12.5061, 1.7637],
  ["Maria meretrix!", 14.4031, 2.1928],
  ["Maria, mater merdae!", 16.7293, 2.2259],
  ["Maledictus sit Deus!", 19.0885, 2.9855],
  ["Maledicta Trinitas!", 22.2074, 1.9636],
  ["Caco in crucem!", 24.3043, 1.3237],
  ["In os Dei caco!", 25.7614, 1.5906],
  ["Christus in inferno ardeat!", 27.4853, 1.9101],
  ["Lambe culum meum, Domine!", 29.5288, 2.3844],
  ["Futuantur omnes sancti!", 32.0465, 3.3824],
  ["Merda sanctissima!", 35.5622, 1.6678],
  ["Sacramentum merdae!", 37.3633, 1.6153],
  ["Per culum Christi!", 39.1119, 1.3467],
  ["Per mentulam Christi!", 40.5919, 2.0151],
  ["Sancta mentula!", 42.7404, 1.5418],
  ["Christus asinus!", 44.4155, 1.5228],
  ["Christus spurcus!", 46.0716, 1.8124],
  ["Caelum ardeat!", 48.0173, 1.4787],
  ["Deus te comburat!", 49.6294, 1.5658],
  ["Futuere!", 51.3285, 1.021],
  ["Maria scrofa!", 52.4829, 1.5387],
  ["Diabolus animam tuam devoret!", 54.1549, 2.1235],
];

export function loadVoices() {
  return {
    nuns: decode(new URL("./cast/curses.mp3", import.meta.url)),
    priest: decode(new URL("./cast/Priest-B.wav", import.meta.url)),
    boy: decode(new URL("./cast/Boy-B.wav", import.meta.url)),
  };
}

async function decode(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const bytes = await res.arrayBuffer();
    // Decode independently of the output session. An app switch can replace
    // that session, and phones may require a gesture to start the speakers.
    const decoder = new OfflineAudioContext(1, 1, 24000);
    return await decoder.decodeAudioData(bytes);
  } catch {
    // Voice loading should never block play or the other sound effects.
    return null;
  }
}

export function chooseLine(previous, random = Math.random) {
  if (previous === -1) return Math.floor(random() * lines.length);
  const index = Math.floor(random() * (lines.length - 1));
  return index < previous ? index : index + 1;
}

export function voicePlayer(tracks) {
  let previous = -1;
  let playing;
  let request = 0;

  function stop() {
    request++;
    if (!playing) return;
    const { source, volume, audio } = playing;
    const now = audio.currentTime;
    volume.gain.setTargetAtTime(0, now, 0.022);
    source.stop(now + 0.1);
    playing = undefined;
  }

  async function shout(audio, bus, speaker = "nuns") {
    const track = tracks?.[speaker];
    if (!track) return;
    stop();
    const current = request;
    const when = audio.currentTime + 0.105;
    const buffer = await track;
    if (!buffer || current !== request || audio.state === "closed") return;
    // Drop an old request on a slow first download.
    if (audio.currentTime - when > 0.7) return;
    let offset = 0,
      duration = buffer.duration;
    if (speaker === "nuns") {
      previous = chooseLine(previous);
      [, offset, duration] = lines[previous];
    }
    const source = audio.createBufferSource();
    const volume = audio.createGain();
    source.buffer = buffer;
    source.connect(volume);
    volume.connect(bus);
    playing = { source, volume, audio };
    source.onended = () => {
      if (playing?.source === source) playing = undefined;
    };
    source.start(Math.max(when, audio.currentTime), offset, duration);
  }
  return { shout, stop };
}
