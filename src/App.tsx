import { useState } from "react";
import { AlarmBridge } from "./native/alarm";

export default function App() {
  const [status, setStatus] = useState("Alarm setup is ready for device testing.");
  const [tone, setTone] = useState<string | null>(null);

  async function chooseTone() {
    try {
      const result = await AlarmBridge.pickTone();
      setTone(result.uri ?? null);
      setStatus(result.title ? `Selected tone: ${result.title}` : "Tone selection cancelled.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not open tone picker.");
    }
  }

  async function testAlarm() {
    try {
      const permission = await AlarmBridge.getAlarmPermission();
      if (!permission.granted) {
        setStatus("Allow exact alarms in Android Settings before scheduling a test.");
        await AlarmBridge.openAlarmPermissionSettings();
        return;
      }
      await AlarmBridge.schedule({
        id: 9001,
        triggerAt: Date.now() + 60_000,
        title: "Chal bhai, walk ka time!",
        body: "Time for a quick walk.",
        toneUri: tone ?? undefined
      });
      setStatus("Test alarm scheduled for one minute from now. Keep this phone nearby.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not schedule test alarm.");
    }
  }

  return (
    <main className="shell">
      <div className="eyebrow">CHAL BHAI <span>•</span> PHASE 1</div>
      <section className="hero">
        <div className="orb" aria-hidden="true">↗</div>
        <p className="kicker">SMALL STEPS. BIG ENERGY.</p>
        <h1>Ready when<br /><em>you are.</em></h1>
        <p className="sub">Your walking habit starts with one reminder.</p>
      </section>
      <section className="panel" aria-labelledby="alarm-heading">
        <div className="panel-head">
          <div><p className="kicker">PERSONALIZE</p><h2 id="alarm-heading">Your alarm tone</h2></div>
          <span className="sound-icon" aria-hidden="true">♫</span>
        </div>
        <p className="muted">{tone ? "A custom device tone is selected." : "Choose any ringtone available on your phone."}</p>
        <button className="secondary" onClick={chooseTone}>Choose my tone</button>
        <button className="primary" onClick={testAlarm}>Schedule 1-minute test alarm <span>↗</span></button>
        <p className="status" role="status" aria-live="polite">{status}</p>
      </section>
      <footer>LOCAL BY DESIGN <span>•</span> NO ACCOUNT NEEDED</footer>
    </main>
  );
}
