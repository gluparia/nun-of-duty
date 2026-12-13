// [spoken line, offset, duration] in seconds. Each clip has a short silent
// lead-in and a separate gap before the next line in the single audio file.
export const lines = [
  ["Merda!", 0, 0.9327],
  ["Sancta merda!", 1.066, 1.6321],
  ["Deus te damnet!", 2.8314, 1.4619],
  ["Deus porcus!", 4.4267, 1.1502],
  ["Deus merdae!", 5.7103, 1.9889],
  ["Christus porcus!", 7.8325, 1.4075],
  ["Christus merdae!", 9.3733, 1.3237],
  ["Futuatur Deus!", 10.8303, 1.5333],
  ["Futuatur Christus!", 12.4969, 1.7637],
  ["Maria meretrix!", 14.3939, 2.1928],
  ["Maria, mater merdae!", 16.7201, 2.2259],
  ["Maledictus sit Deus!", 19.0793, 2.9855],
  ["Maledicta Trinitas!", 22.1982, 1.9636],
  ["Caco in crucem!", 24.2951, 1.3237],
  ["In os Dei caco!", 25.7522, 1.5906],
  ["Christus in inferno ardeat!", 27.4761, 1.9101],
  ["Lambe culum meum, Domine!", 29.5196, 2.3844],
  ["Futuantur omnes sancti!", 32.0373, 3.3824],
  ["Merda sanctissima!", 35.553, 1.6678],
  ["Sacramentum merdae!", 37.3541, 1.6153],
  ["Per culum Christi!", 39.1027, 1.3467],
  ["Per mentulam Christi!", 40.5827, 2.0151],
  ["Sancta mentula!", 42.7312, 1.5418],
  ["Merda divina!", 44.4063, 1.5295],
  ["Merda aeterna!", 46.0692, 1.2788],
  ["Caelum ardeat!", 47.4813, 1.4787],
  ["Deus te comburat!", 49.0933, 1.5658],
  ["Futuere!", 50.7925, 1.021],
  ["Merda es!", 51.9468, 0.9709],
  ["Diabolus animam tuam devoret!", 53.051, 2.1235],
];

export async function loadVoices() {
  try {
    const res = await fetch(new URL("./cast/curses.mp3", import.meta.url));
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

export function voicePlayer(track) {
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

  async function shout(audio, bus) {
    if (!track) return;
    stop();
    const current = request;
    const when = audio.currentTime + 0.105;
    const buffer = await track;
    if (!buffer || current !== request || audio.state === "closed") return;
    // Drop an old request on a slow first download.
    if (audio.currentTime - when > 0.7) return;
    previous = chooseLine(previous);
    const [, offset, duration] = lines[previous];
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
