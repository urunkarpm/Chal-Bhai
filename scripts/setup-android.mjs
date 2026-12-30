import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const nativeDir = path.join(root, "native/android");
const appSrc = path.join(root, "android/app/src");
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
]) {
  await cp(path.join(nativeDir, name), path.join(javaDir, name));
}

// Keep exactly one MainActivity source in the app source set. Capacitor
// generates a starter activity; replace it rather than compiling two classes.
async function findMainActivities(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await findMainActivities(full));
    else if (entry.isFile() && /^MainActivity\.(kt|java)$/.test(entry.name)) found.push(full);
  }
  return found;
}
const activities = await findMainActivities(appSrc);
for (const generatedActivity of activities) await rm(generatedActivity);
await writeFile(path.join(javaDir, "MainActivity.kt"), await readFile(path.join(nativeDir, "MainActivity.kt"), "utf8"));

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
for (const [key, value] of Object.entries({ minSdkVersion: 36, compileSdkVersion: 36.1, targetSdkVersion: 36 })) {
  const pattern = new RegExp("(\\b" + key + "\\s*=\\s*)\\d+(?:\\.\\d+)?");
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

// Capacitor currently selects AndroidX Core 1.19.x transitively. Core 1.18.0 includes the
// PictureInPictureProvider API Capacitor needs and targets compile SDK 36.1. Keep Core on the API-36.1-compatible 1.18.0 line for this build.
const corePin = [
  "configurations.configureEach {",
  "    resolutionStrategy.force(",
  "        \"androidx.core:core:1.18.0\",",
  "        \"androidx.core:core-ktx:1.18.0\"",
  "    )",
  "}",
  ""
].join("\n");
if (!gradle.includes("androidx.core:core:1.18.0")) {
  gradle = gradle.replace(/\s*$/, "\n") + "\n" + corePin;
  await writeFile(gradlePath, gradle);
}
// Apply the AndroidX pin at the root so it also covers the Capacitor library
// subproject (an app-module-only resolution rule is not sufficient).
const rootGradlePath = path.join(root, "android/build.gradle");
let rootGradle = await readFile(rootGradlePath, "utf8");
const rootCorePin = [
  "",
  "allprojects {",
  "    configurations.configureEach {",
  '        resolutionStrategy.force("androidx.core:core:1.18.0", "androidx.core:core-ktx:1.18.0")',
  "    }",
  "}",
  ""
].join("\n");
if (!rootGradle.includes("androidx.core:core-ktx:1.18.0")) {
  rootGradle = rootGradle.replace(/\s*$/, "") + rootCorePin;
  await writeFile(rootGradlePath, rootGradle);
}
console.log("Android native plugins, one MainActivity, manifest entries, SDK levels, Health Connect dependencies, and API-36.1-compatible AndroidX Core integrated.");
