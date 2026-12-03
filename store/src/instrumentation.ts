export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startBackgroundWork } = await import("./server/mail.ts");
    startBackgroundWork();
  }
}
