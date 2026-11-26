
from fastmcp import FastMCP
import paho.mqtt.client as mqtt

# Création du serveur MCP
mcp = FastMCP("SmartHome-Controller")

# Configuration MQTT
BROKER = "broker.hivemq.com"
PORT = 1883
TOPIC = "smarthome/demo2026/led/cmd"


@mcp.tool
def control_led(state: str) -> str:
    """
    Allume ou éteint la LED connectée à l'ESP32.
    state doit être ON ou OFF.
    """

    state = state.upper().strip()

    if state not in ["ON", "OFF"]:
        return "Erreur : utilise ON ou OFF."

    client = mqtt.Client(
        mqtt.CallbackAPIVersion.VERSION2,
        client_id="mcp-led-controller"
    )

    try:
        client.connect(BROKER, PORT, 60)
        client.loop_start()

        result = client.publish(TOPIC, state, qos=0)
        result.wait_for_publish(timeout=5)

        if result.rc != mqtt.MQTT_ERR_SUCCESS:
            return "Erreur lors de l'envoi MQTT."

        return f"Commande envoyée avec succès : LED {state}"

    except Exception as error:
        return f"Erreur MQTT : {error}"

    finally:
        client.loop_stop()
        client.disconnect()


if __name__ == "__main__":
    mcp.run()
