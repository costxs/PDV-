
async function testConnection() {
    try {
        console.log("Testing connection to http://localhost:3001/products...");
        const response = await fetch('http://localhost:3001/products');
        console.log("Status:", response.status);
        if (response.ok) {
            const data = await response.json();
            console.log("Success! Received " + data.length + " products.");
        } else {
            console.log("Failed with status " + response.status);
            const text = await response.text();
            console.log("Raw response:", text);
            try {
                const json = JSON.parse(text);
                console.log("Parsed error:", json);
            } catch (e) {
                // ignore
            }
        }
    } catch (error) {
        console.error("Connection failed:", error.message);
        if (error.cause) console.error("Cause:", error.cause);
    }
}

testConnection();
