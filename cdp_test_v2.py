import asyncio
import websockets
import json

async def test_cdp():
    ws_url = "ws://localhost:9223/devtools/page/37DDD9E0D0F7C105DDECE8EF667F93F2"
    print(f"Connecting to {ws_url}...")
    try:
        async with websockets.connect(ws_url) as ws:
            print("Connected.")
            
            async def cmd(method, params=None):
                msg = {"id": 1, "method": method, "params": params or {}}
                await ws.send(json.dumps(msg))
                # Skip notifications, wait for the response to id: 1
                while True:
                    resp = json.loads(await ws.recv())
                    if resp.get("id") == 1:
                        return resp

            await cmd("Runtime.enable")
            
            # Check toggle
            res = await cmd("Runtime.evaluate", {"expression": "!!document.getElementById('presidio-shield-container')"})
            is_present = res.get('result', {}).get('result', {}).get('value')
            print(f"Toggle present: {is_present}")
            
            # Check input selector
            res = await cmd("Runtime.evaluate", {"expression": "!!document.querySelector('#prompt-textarea')" })
            input_present = res.get('result', {}).get('result', {}).get('value')
            print(f"Input (#prompt-textarea) present: {input_present}")
            
            # Check for console logs from the extension
            res = await cmd("Runtime.evaluate", {"expression": "window.presidio_logs || 'No logs'"})
            print(f"Logs: {res.get('result', {}).get('result', {}).get('value')}")

    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(test_cdp())
