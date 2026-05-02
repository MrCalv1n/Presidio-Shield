import asyncio
import websockets
import json
import sys

async def cdp_command(ws, method, params=None):
    msg = {"id": 1, "method": method}
    if params:
        msg["params"] = params
    await ws.send(json.dumps(msg))
    resp = await ws.recv()
    return json.loads(resp)

async def test_cdp():
    ws_url = "ws://localhost:9223/devtools/page/37DDD9E0D0F7C105DDECE8EF667F93F2"
    print(f"Connecting to {ws_url}...")
    try:
        async with websockets.connect(ws_url) as ws:
            print("Connected. Enabling Runtime and Log...")
            await cdp_command(ws, "Runtime.enable")
            await cdp_command(ws, "Log.enable")
            
            # Check for our toggle
            script = "document.getElementById('presidio-shield-container') ? 'FOUND' : 'NOT_FOUND'"
            print(f"Evaluating script: {script}")
            result = await cdp_command(ws, "Runtime.evaluate", {"expression": script})
            print(f"Result: {result.get('result', {}).get('value')}")
            
            # If not found, check why
            if result.get('result', {}).get('value') == 'NOT_FOUND':
                print("Checking for Presidio logs in console...")
                # We can't easily get past logs via CDP without a specialized tool, 
                # but we can listen for new ones.
                # Let's try to reload the page to see if extension loads
                print("Reloading page...")
                await cdp_command(ws, "Page.reload")
                await asyncio.sleep(5)
                result = await cdp_command(ws, "Runtime.evaluate", {"expression": script})
                print(f"Result after reload: {result.get('result', {}).get('value')}")

    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(test_cdp())
