/**
 * Dev-server bridge: reads the LEVIT board over USB serial and streams it
 * to the page as Server-Sent Events at /__sensor.
 *
 * The board (ESP32, 115200 baud) prints one JSON line ~20 times a second:
 *   {"tilt":3.3,"level":0.00,"brightness":0,"on":false}
 *
 * The port is found automatically (/dev/cu.usbserial-*, usbmodem*, …);
 * set SENSOR_PORT=/dev/cu.xxx to pick one. Close the Arduino serial
 * monitor / Unity first — only one program can read the port at a time.
 *
 * Python's termios is used to open the port so no native npm module is
 * needed; python3 ships with macOS.
 */
import { spawn, type ChildProcess } from "node:child_process"
import fs from "node:fs"
import type { ServerResponse } from "node:http"
import type { Plugin } from "vite"

const BAUD = 115200
const HISTORY = 30 // readings kept for new pages, one per HISTORY_GAP
const HISTORY_GAP = 1500

const READER = `
import os, sys, termios, select
port, baud = sys.argv[1], int(sys.argv[2])
fd = os.open(port, os.O_RDONLY | os.O_NOCTTY | os.O_NONBLOCK)
a = termios.tcgetattr(fd)
speed = getattr(termios, 'B%d' % baud)
a[4] = a[5] = speed
a[2] |= termios.CREAD | termios.CLOCAL
a[3] = 0
a[0] = 0
termios.tcsetattr(fd, termios.TCSANOW, a)
buf = b''
while True:
    r, _, _ = select.select([fd], [], [], 1.0)
    if not r:
        continue
    try:
        chunk = os.read(fd, 4096)
    except BlockingIOError:
        continue
    if not chunk:
        sys.exit(2)
    buf += chunk
    *lines, buf = buf.split(b'\\n')
    for line in lines:
        sys.stdout.write(line.decode('utf-8', 'replace').strip() + '\\n')
    sys.stdout.flush()
`

function findPort(): string | null {
  if (process.env.SENSOR_PORT) return process.env.SENSOR_PORT
  try {
    const name = fs
      .readdirSync("/dev")
      .find((n) => /^cu\.(usbserial|usbmodem|SLAB_USBtoUART|wchusbserial)/.test(n))
    return name ? `/dev/${name}` : null
  } catch {
    return null
  }
}

export function sensorBridge(): Plugin {
  const clients = new Set<ServerResponse>()
  const history: string[] = []
  let lastKept = 0
  let status: "searching" | "connected" = "searching"
  let child: ChildProcess | null = null
  let retry: NodeJS.Timeout | null = null
  let stopped = false

  const send = (res: ServerResponse, event: string, data: string) => res.write(`event: ${event}\ndata: ${data}\n\n`)
  const broadcast = (event: string, data: string) => clients.forEach((c) => send(c, event, data))
  const setStatus = (s: typeof status) => {
    status = s
    broadcast("status", s)
  }

  const connect = () => {
    retry = null
    if (stopped) return
    const port = findPort()
    if (!port) {
      setStatus("searching")
      retry = setTimeout(connect, 2000)
      return
    }
    const py = spawn("python3", ["-u", "-c", READER, port, String(BAUD)], { stdio: ["ignore", "pipe", "pipe"] })
    child = py
    let partial = ""
    py.stdout!.setEncoding("utf8")
    py.stdout!.on("data", (chunk: string) => {
      partial += chunk
      const lines = partial.split("\n")
      partial = lines.pop() ?? ""
      for (const line of lines) {
        if (!line.startsWith("{")) continue // "# …" comments and boot noise
        try {
          JSON.parse(line)
        } catch {
          continue
        }
        if (status !== "connected") setStatus("connected")
        broadcast("reading", line)
        const now = Date.now()
        if (now - lastKept >= HISTORY_GAP) {
          lastKept = now
          history.push(line)
          if (history.length > HISTORY) history.shift()
        }
      }
    })
    py.on("exit", () => {
      child = null
      setStatus("searching")
      if (!stopped) retry = setTimeout(connect, 2000)
    })
  }

  return {
    name: "levit-sensor-bridge",
    apply: "serve",
    configureServer(server) {
      connect()
      server.httpServer?.on("close", () => {
        stopped = true
        if (retry) clearTimeout(retry)
        child?.kill()
      })
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] !== "/__sensor") return next()
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        })
        send(res, "status", status)
        send(res, "history", `[${history.join(",")}]`)
        clients.add(res)
        req.on("close", () => clients.delete(res))
      })
    },
  }
}
