import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const nativeDir = path.join(root, "native/android");
const javaDir = path.join(root, "android/app/src/main/java/com/chalbhai/steps");

await mkdir(javaDir, { recursive: true });
for (const name of [
  "AlarmPlugin.kt",
  "AlarmStore.kt",
  "AlarmReceiver.kt",
  "AlarmRestoreReceiver.kt",
  "AlarmPlaybackService.kt",
  "AlarmRingingActivity.kt",
  "HealthConnectPlugin.kt",
  "MainActivity.kt",
]) {
  await cp(path.join(nativeDir, name), path.join(javaDir, name));
}

const manifestPath = path.join(root, "android/app/src/main/AndroidManifest.xml");
let manifest = await readFile(manifestPath, "utf8");
const snippet = await readFile(path.join(nativeDir, "AndroidManifest.snippet.xml"), "utf8");
const permissions = [...snippet.matchAll(/<uses-permission\b[^>]*\/>/g)].map((m) => m[0]);
for (const permission of permissions) {
  const name = permission.match(/android:name="([^"]+)"/)?.[1];
  if (name && !manifest.includes('android:name="' + name + '"')) {
    manifest = manifest.replace(/<application\b/, permission + "\n    <application");
  }
}
const queries = snippet.match(/<queries>[\s\S]*?<\/queries>/)?.[0];
if (queries && !manifest.includes("<queries>")) {
  manifest = manifest.replace(/<application\b/, queries + "\n    <application");
}
const appBlock = snippet.match(/<application>([\s\S]*?)<\/application>/)?.[1] ?? "";
for (const component of appBlock.match(/<(receiver|service|activity)\b[\s\S]*?<\/\1>/g) ?? []) {
  const name = component.match(/android:name="([^"]+)"/)?.[1];
  if (name && !manifest.includes('android:name="' + name + '"')) {
    manifest = manifest.replace("</application>", "    " + component.trim() + "\n    </application>");
  }
}
await writeFile(manifestPath, manifest);

const variablesPath = path.join(root, "android/variables.gradle");
let variables = await readFile(variablesPath, "utf8");
for (const [key, value] of Object.entries({ minSdkVersion: 36, compileSdkVersion: 37, targetSdkVersion: 37 })) {
  const pattern = new RegExp("(\\b" + key + "\\s*=\\s*)\\d+");
  if (pattern.test(variables)) variables = variables.replace(pattern, "$1" + value);
  else throw new Error("Could not find " + key + " in android/variables.gradle");
}
await writeFile(variablesPath, variables);

const gradlePath = path.join(root, "android/app/build.gradle");
let gradle = await readFile(gradlePath, "utf8");
const dependencyBlock = gradle.match(/dependencies\s*\{[\s\S]*?\n\}/);
if (!dependencyBlock) throw new Error("Could not find app dependencies block");
if (!gradle.includes("androidx.health.connect:connect-client")) {
  const additions = [
    '    implementation "androidx.health.connect:connect-client:1.1.0"',
    '    implementation "org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2"',
  ].join("\n");
  gradle = gradle.replace(dependencyBlock[0], dependencyBlock[0].replace(/\n\}/, "\n" + additions + "\n}"));
}
await writeFile(gradlePath, gradle);
console.log("Android native plugins, manifest entries, SDK levels, and Health Connect dependencies integrated.");
