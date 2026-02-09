const express = require('express');
const router = express.Router();
const supabase = require('../config/supabaseClient');

// eSSL / ZKTeco devices often use this path structure:
// http://server_ip:port/iclock/cdata?SN=...&table=...

const fs = require('fs');

// 1. Handshake / Configuration Request
router.get('/cdata', async (req, res) => {
    fs.appendFileSync('cloud_debug.log', `[${new Date().toISOString()}] GET /cdata Query: ${JSON.stringify(req.query)}\n`);
    console.log('Device GET /cdata:', req.query);
    res.send('OK');
});

// 2. Receive Attendance Data (The main one)
router.post('/cdata', async (req, res) => {
    // Data often comes as text body line by line
    // Example query: table=ATTLOG&amp;Stamp=9999
    // Example body:
    // 1	2023-10-27 10:00:00	0	1	0	0	0
    const bodyStr = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    fs.appendFileSync('cloud_debug.log', `[${new Date().toISOString()}] POST /cdata Query: ${JSON.stringify(req.query)} Body: ${bodyStr}\n`);

    console.log('Device POST /cdata');
    console.log('Query:', req.query);
    console.log('Body:', req.body);

    try {
        const table = req.query.table;

        // Handle Attendance Logs (ATTLOG)
        // Some devices use 'ATTLOG', others 'attendance'
        if (table === 'ATTLOG' || table === 'attendance') {
            const bodyText = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
            const lines = bodyText.split('\n');

            for (const line of lines) {
                if (!line.trim()) continue;

                // Typical ADMS format: ID <tab> Time <tab> State <tab> Verification
                const parts = line.split('\t');
                if (parts.length < 2) continue;

                const empIdFromDevice = parts[0].trim();
                const timestamp = parts[1].trim();
                const state = parts[2] ? parts[2].trim() : '0'; // 0=In, 1=Out

                // Map State to Type
                let type = 'Check In';
                if (state === '1') type = 'Check Out';
                if (state === '4') type = 'Overtime In';
                if (state === '5') type = 'Overtime Out';

                console.log(`Processing: ID=${empIdFromDevice} Time=${timestamp} State=${state}`);

                // Find User in DB (Assuming device ID matches employee_id)
                const { data: user } = await supabase
                    .from('users')
                    .select('id')
                    .eq('employee_id', empIdFromDevice)
                    .single();

                if (user) {
                    const { error } = await supabase
                        .from('attendance_logs')
                        .insert([
                            {
                                user_id: user.id,
                                type: type,
                                timestamp: timestamp,
                                location: 'Device',
                                method: 'Fingerprint'
                            }
                        ]);
                    if (error) console.error('Insert Error:', error.message);
                    else console.log(`Logged: ${empIdFromDevice} - ${type}`);
                } else {
                    console.log(`User not found for Device ID: ${empIdFromDevice}`);
                }
            }

            return res.send('OK');
        }

        res.send('OK');
    } catch (e) {
        console.error("Error processing device data:", e);
        res.status(500).send('ERROR');
    }
});

// 3. Device looking for commands
router.get('/getrequest', (req, res) => {
    console.log('Device Heartbeat (getrequest):', req.query);
    res.send('OK');
});

router.post('/devicecmd', (req, res) => {
    console.log('Device Command Response:', req.body);
    res.send('OK');
});

module.exports = router;
