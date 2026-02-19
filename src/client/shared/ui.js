export class UIManager {
    constructor() {
        this.elements = {};
    }
    init(elementIds) {
        for (const [key, id] of Object.entries(elementIds)) {
            this.elements[key] = document.getElementById(id);
            if (!this.elements[key]) {
                console.warn(`Element with id '${id}' not found`);
            }
        }
    }
    updateConnectionStatus(connected) {
        const dot = this.elements['statusDot'];
        if (dot) {
            dot.classList.toggle('connected', connected);
        }
        const text = this.elements['statusText'];
        if (text) {
            text.textContent = connected ? 'Connected to PLC' : 'Reconnecting...';
        }
    }
    updateData(data) {
        const numericFields = ['status', 'clock', 'pos', 'byte1', 'byte2'];
        for (const key of numericFields) {
            const el = this.elements[key];
            if (el && data[key] !== undefined) {
                el.textContent = String(data[key]);
            }
        }
        if (this.elements['position'] && data.position !== undefined) {
            this.elements['position'].textContent = data.position.toFixed(3);
        }
        if (this.elements['speed'] && data.speed !== undefined) {
            this.elements['speed'].textContent = data.speed.toFixed(3);
        }
        if (this.elements['temperature'] && data.temperature !== undefined) {
            this.elements['temperature'].textContent = data.temperature.toFixed(2);
        }
    }
    setupWriteInput(wsClient, variableName = 'write1') {
        const input = this.elements['writeInput'];
        const button = this.elements['writeButton'];
        if (!input || !button) {
            console.warn('Write input elements not found');
            return;
        }
        const sendValue = () => {
            const value = parseInt(input.value, 10);
            if (isNaN(value) || value < 0 || value > 255) {
                alert('Enter a value from 0 to 255');
                return;
            }
            if (wsClient.write(variableName, value)) {
                console.log(`✅ Sent to PLC: ${variableName} = ${value}`);
                button.textContent = '✓ Sent';
                setTimeout(() => {
                    button.textContent = 'Write';
                }, 1000);
            }
            else {
                alert('No connection to server');
            }
        };
        button.addEventListener('click', sendValue);
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter')
                sendValue();
        });
    }
    updateFPS(fps) {
        if (this.elements['fps']) {
            this.elements['fps'].textContent = String(Math.round(fps));
        }
    }
    updateLatency(latency) {
        if (this.elements['latency']) {
            this.elements['latency'].textContent = `${latency}ms`;
        }
    }
    onStatus(_message) {
        // Override in subclass or use onStatusUpdate callback if needed
    }
    update(key, value) {
        if (this.elements[key]) {
            this.elements[key].textContent = String(value);
        }
    }
    get(key) {
        return this.elements[key] ?? null;
    }
}
