const express = require('express');
const router = express.Router();
const ZKLib = require('zkteco-js');
const supabase = require('../config/supabaseClient');

// Helper to connect and execute function
const withDevice = async (ip, port, commKey, callback) => {
    fs.appendFileSync('debug.log', `[${new Date().toISOString()}] withDevice called for ${ip}:${port} Key:${commKey}\n`);
    let zk;
    try {
        fs.appendFileSync('debug.log', `[${new Date().toISOString()}] Initializing ZKLib... (Inport: 0)\n`);
        zk = new ZKLib(ip, port || 4370, 10000, 0);
        if (commKey) zk.commKey = commKey;

        fs.appendFileSync('debug.log', `[${new Date().toISOString()}] Calling createSocket...\n`);
        await zk.createSocket();
        fs.appendFileSync('debug.log', `[${new Date().toISOString()}] Socket Created. Executing callback...\n`);

        const res = await callback(zk);
        fs.appendFileSync('debug.log', `[${new Date().toISOString()}] Callback done.\n`);

        return res;
    } catch (e) {
        fs.appendFileSync('debug.log', `[${new Date().toISOString()}] withDevice Error: ${JSON.stringify(e)}\n`);
        throw e;
    } finally {
        try {
            if (zk) {
                fs.appendFileSync('debug.log', `[${new Date().toISOString()}] Disconnecting...\n`);
                await zk.disconnect();
                fs.appendFileSync('debug.log', `[${new Date().toISOString()}] Disconnected.\n`);
            }
        } catch (err) {
            console.error('Error disconnecting:', err);
            fs.appendFileSync('debug.log', `[${new Date().toISOString()}] Error disconnecting: ${err.toString()}\n`);
        }
    }
};

// Test Connection
router.post('/connect', async (req, res) => {
    const { ip, port } = req.body;
    if (!ip) return res.status(400).json({ msg: 'Device IP is required' });

    try {
        await withDevice(ip, port, async (zk) => {
            const info = await zk.getInfo();
            res.json({ msg: 'Connected successfully', info });
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ msg: 'Connection failed', error: e.toString() });
    }
});

const fs = require('fs');

// Sync Attendance Logs
router.post('/sync', async (req, res) => {
    const { ip, port, commKey } = req.body;
    fs.appendFileSync('debug.log', `[${new Date().toISOString()}] Sync Request for ${ip} Key:${commKey}\n`);

    if (!ip) return res.status(400).json({ msg: 'Device IP is required' });

    try {
        const logs = await withDevice(ip, port, commKey, async (zk) => {
            const attendances = await zk.getAttendances();
            return attendances; // Returns array of logs
        });

        console.log(`Fetched ${logs.length} logs from device`);
        fs.appendFileSync('debug.log', `[${new Date().toISOString()}] Fetched ${logs.length} logs\n`);
        let newCount = 0;

        for (const log of logs) {
            // log structure from zkteco-js: { userSn, deviceUserId, recordTime, ip }
            console.log('Processing log:', JSON.stringify(log));

            // Map User ID
            const { data: user, error: userError } = await supabase
                .from('users')
                .select('id')
                .eq('employee_id', log.deviceUserId)
                .single();

            if (userError && userError.code !== 'PGRST116') { // PGRST116 is "Row not found"
                fs.appendFileSync('debug.log', `[${new Date().toISOString()}] User Lookup Error: ${JSON.stringify(userError)}\n`);
            }

            if (user) {
                // Check if log exists
                const timestamp = new Date(log.recordTime).toISOString();

                const { data: existing } = await supabase
                    .from('attendance_logs')
                    .select('id')
                    .eq('user_id', user.id)
                    .eq('timestamp', timestamp)
                    .single();

                if (!existing) {
                    await supabase.from('attendance_logs').insert([{
                        user_id: user.id,
                        type: 'Check In', // Defaulting to Check In for now, device state mapping needed
                        timestamp: timestamp,
                        location: 'Device ' + ip,
                        method: 'Fingerprint'
                    }]);
                    newCount++;
                }
            }
        }

        res.json({ msg: 'Sync complete', newLogs: newCount, totalFetched: logs.length });

    } catch (e) {
        console.error(e);
        fs.appendFileSync('debug.log', `[${new Date().toISOString()}] Sync Error: ${e.toString()}\n${e.stack}\n`);
        res.status(500).json({ msg: 'Sync failed', error: e.toString() });
    }
});

module.exports = router;
