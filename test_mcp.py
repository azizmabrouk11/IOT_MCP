
import asyncio
from fastmcp import Client
from led_mcp_server import mcp

async def main():
    async with Client(mcp) as client:

        # Afficher les outils disponibles
        tools = await client.list_tools()

        print("Available MCP tools:")
        for tool in tools:
            print("-", tool.name)

        # Appeler l'outil
        result = await client.call_tool(
            "control_led",
            {"state": "ON"}
        )

        print("\nTool result:")
        print(result)

asyncio.run(main())
