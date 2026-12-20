// Every mount owns its own resources. Navigation retires pending callbacks.
export function mountMedia(root, { btn, stat }) {
  const get = (key) => root.querySelector("#" + key);
  const status = get("media-status");
  if (!status) return null;
  let generation = 0,
    ready = false,
    count = 0,
    dispose = () => {};
  const tell = (message) => (status.textContent = message);
  const active = (id) => id === generation && status.isConnected;
  function stop() {
    generation++;
    dispose();
    dispose = () => {};
  }
  function paint(canvas, phase) {
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#f9eacb";
    ctx.fillRect(0, 0, 800, 420);
    ctx.fillStyle = "#f6a45b";
    ctx.beginPath();
    ctx.arc(530 + 60 * Math.cos(phase), 144, 86, 0, Math.PI * 2);
    ctx.fill();
    for (let k = 0; k < 10; k++) {
      ctx.fillStyle = ["#aae0b2", "#569b86", "#347969", "#145849", "#083f38"][
        Math.floor(k / 2)
      ];
      ctx.beginPath();
      ctx.moveTo(0, 420);
      for (let x = 0; x <= 800; x += 4)
        ctx.lineTo(
          x,
          180 +
            25 * k +
            30 * Math.sin(phase + k * 0.7 + x / 102) +
            14 * Math.sin(x / 42 + k),
        );
      ctx.lineTo(800, 420);
      ctx.fill();
    }
    ctx.font = "bold 24px system-ui";
    ctx.fillStyle = "#103b33";
    ctx.fillText("CANOPY    /    TIDE SERIES", 36, 55);
  }
  async function render() {
    stop();
    const id = generation;
    const fixture = get("fixture").value;
    const canvas = get("print");
    canvas.hidden = true;
    get("keep").replaceChildren();
    ready = false;
    tell("Rendering…");
    // Late fixtures deliberately finish even when canceled.
    await new Promise((resolve) =>
      setTimeout(resolve, fixture === "late" ? 2600 : 600),
    );
    if (!active(id)) return;
    if (fixture === "failed")
      return tell("Renderer failed. Try another outcome.");
    const output = document.createElement("canvas");
    output.width = 800;
    output.height = 420;
    paint(output, id * 0.8);
    const blob =
      fixture === "malformed"
        ? new Blob(["bad"], { type: "image/png" })
        : await new Promise((resolve) => output.toBlob(resolve));
    try {
      const frame = await createImageBitmap(blob);
      try {
        if (!active(id)) return;
        if (frame.width !== 800 || frame.height !== 420) throw Error();
        canvas.getContext("2d").drawImage(frame, 0, 0);
      } finally {
        frame.close();
      }
      canvas.hidden = false;
      ready = true;
      get("keep").innerHTML = btn("Keep revision", "keep");
      tell("Ready for review");
    } catch {
      if (active(id)) tell("Invalid image rejected");
    }
  }
  async function connect() {
    stop();
    const id = generation;
    const video = get("receiver");
    const menu = get("play");
    const meters = get("meters");
    menu.replaceChildren();
    meters.replaceChildren();
    tell("Connecting local peers…");
    const cleanup = [];
    dispose = () => {
      for (const fn of cleanup.reverse()) fn();
    };
    try {
      const context = new AudioContext();
      cleanup.push(() => context.close().catch(() => {}));
      const sender = new RTCPeerConnection({ iceServers: [] });
      const receiver = new RTCPeerConnection({ iceServers: [] });
      cleanup.push(
        () => sender.close(),
        () => receiver.close(),
      );
      const card = document.createElement("canvas");
      card.width = 800;
      card.height = 420;
      paint(card, 0);
      const timer = setInterval(() => paint(card, performance.now() / 900), 80);
      const stream = card.captureStream(12);
      const audio = context.createMediaStreamDestination();
      const tone = context.createOscillator();
      tone.frequency.value = 330;
      tone.connect(audio);
      tone.start();
      stream.addTrack(audio.stream.getAudioTracks()[0]);
      cleanup.push(
        () => clearInterval(timer),
        () => tone.stop(),
        () => stream.getTracks().forEach((t) => t.stop()),
      );
      stream.getTracks().forEach((track) => sender.addTrack(track, stream));
      const remote = new MediaStream();
      receiver.ontrack = ({ track }) => {
        if (active(id)) remote.addTrack(track);
      };
      cleanup.push(() => {
        video.pause();
        video.srcObject = null;
        remote.getTracks().forEach((t) => t.stop());
      });
      // Exchange complete local descriptions. No ICE candidates leave this tab.
      async function deliver(from, to, description) {
        await from.setLocalDescription(description);
        if (from.iceGatheringState !== "complete") {
          await new Promise((resolve) => {
            const timer = setTimeout(resolve, 1200);
            from.onicegatheringstatechange = () => {
              if (from.iceGatheringState === "complete") {
                clearTimeout(timer);
                resolve();
              }
            };
          });
        }
        if (active(id)) await to.setRemoteDescription(from.localDescription);
      }
      await deliver(sender, receiver, await sender.createOffer());
      if (!active(id)) return;
      await deliver(receiver, sender, await receiver.createAnswer());
      if (!active(id)) return;
      video.muted = true;
      video.srcObject = remote;
      tell("Playback held");
      menu.innerHTML = btn("Retry playback", "retryMedia");
      const analyser = context.createAnalyser();
      const source = context.createMediaStreamSource(remote);
      source.connect(analyser);
      cleanup.push(() => source.disconnect());
      const buffer = new Float32Array(analyser.fftSize);
      menu.onclick = async () => {
        menu.replaceChildren();
        tell("Checking decoded signal…");
        try {
          await context.resume();
          await video.play();
          if (!active(id)) return;
          let measuring = false;
          const started = performance.now();
          const check = setInterval(async () => {
            if (measuring || !active(id)) return;
            measuring = true;
            try {
              const stats = await receiver.getStats();
              if (!active(id)) return;
              let packets = 0,
                frames = 0;
              stats.forEach((v) => {
                if (v.type !== "inbound-rtp") return;
                if (v.kind === "audio") packets += v.packetsReceived || 0;
                if (v.kind === "video") frames += v.framesDecoded || 0;
              });
              analyser.getFloatTimeDomainData(buffer);
              const level = Math.round(
                100 *
                  Math.sqrt(
                    buffer.reduce((s, x) => s + x * x, 0) / buffer.length,
                  ),
              );
              meters.innerHTML =
                stat("Audio packets", packets) +
                stat("Video frames", frames) +
                stat("RMS", level + "%");
              const message =
                packets && frames && level
                  ? "Receiving audio and video"
                  : performance.now() - started > 6500
                    ? "Signal incomplete. Reconnect peers."
                    : "Checking decoded signal…";
              if (status.textContent !== message) tell(message);
            } catch {
              if (active(id)) tell("Signal interrupted. Reconnect peers.");
            } finally {
              measuring = false;
            }
          }, 300);
          cleanup.push(() => clearInterval(check));
        } catch {
          if (active(id)) {
            tell("Playback blocked");
            menu.innerHTML = btn("Retry playback", "retryMedia");
          }
        }
      };
      cleanup.push(() => {
        menu.onclick = null;
      });
    } catch {
      if (active(id)) {
        stop();
        tell("Unable to connect. Check WebRTC support and retry.");
      }
    }
  }
  return {
    stop,
    run(job) {
      switch (job) {
        case "render":
          render();
          break;
        case "cancel":
          stop();
          get("keep").replaceChildren();
          get("print").hidden = true;
          ready = false;
          tell("Canceled");
          break;
        case "keep": {
          if (!ready) return;
          ready = false;
          const copy = get("print").cloneNode(false);
          copy.removeAttribute("id");
          copy.getContext("2d").drawImage(get("print"), 0, 0);
          copy.setAttribute("role", "img");
          copy.setAttribute("aria-label", "Tide study " + ++count);
          get("prints").prepend(copy);
          get("keep").replaceChildren();
          tell("Revision " + count + " saved");
          break;
        }
        case "connect":
          connect();
          break;
        case "leave":
          stop();
          get("play").replaceChildren();
          get("meters").replaceChildren();
          tell("Room closed");
          break;
      }
    },
  };
}
