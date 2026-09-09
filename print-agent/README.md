# SmartPrint print agent

Small Node service that runs on the shop PC connected to the printer.

## Setup

1. Install Node 18+ on the counter PC.
2. (Real printing on Windows) install [SumatraPDF](https://www.sumatrapdfreader.org/).
3. Copy this `print-agent` folder to the PC.
4. Create a `.env` or set the variables below, then run:

```bash
PRINT_AGENT_TOKEN=<token from the app's secrets> \
SMARTPRINT_URL=https://your-smartprint-site \
node index.js
```

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `SMARTPRINT_URL` | `http://localhost:8080` | Base URL of the web app |
| `PRINT_AGENT_TOKEN` | — | Shared secret, must match the backend |
| `POLL_INTERVAL_MS` | `4000` | How often it checks for jobs |
| `PRINTER_NAME` | default printer | OS printer name |
| `SUMATRA_PATH` | `C:/Program Files/SumatraPDF/SumatraPDF.exe` | Windows print helper |
| `MOCK_PRINT_SECONDS` | `6` | Mock mode simulated print time |
| `MAX_ATTEMPTS` | `2` | Retries per job before reporting failure |

Mock vs real printing is controlled from the admin dashboard (Printer page); the agent follows
whatever the server reports.

## How it works

```
heartbeat  -> printer marked online, returns mode + pause state
claim      -> database hands out the oldest paid job (FIFO, row-locked)
download   -> short-lived signed link to the PDF
print      -> PrintAdapter (mock / SumatraPDF / CUPS)
status     -> PRINTING, then COMPLETED or FAILED
```

If the PC is off or the network drops, jobs simply stay in the queue and resume when the agent
reconnects. Files are deleted automatically after the retention window set in admin settings.

## Run as a service (Windows)

Use [NSSM](https://nssm.cc/): `nssm install SmartPrintAgent "C:\Program Files\nodejs\node.exe" "C:\smartprint\print-agent\index.js"`,
set the environment variables in the service properties, then start it.
