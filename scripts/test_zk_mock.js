const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

// Load env vars
dotenv.config({ path: path.join(__dirname, '../.env') });

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

// Mock Data representing what zkteco-js returns
const mockLogs = [
    {
        userSn: 1,
        deviceUserId: '1001', // Should match an employee_id in DB
        recordTime: new Date().toISOString(),
        ip: '192.168.1.201'
    },
    {
        userSn: 2,
        deviceUserId: '1002', // Should match another
        recordTime: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
        ip: '192.168.1.201'
    }
];

async function testSync() {
    console.log('--- Starting Mock Sync Test ---');
    console.log(`Mocking ${mockLogs.length} logs...`);

    let newCount = 0;

    for (const log of mockLogs) {
        console.log(`Processing mock log for user ${log.deviceUserId} at ${log.recordTime}`);

        // 1. Find User
        const { data: user, error: userError } = await supabase
            .from('users')
            .select('id, name')
            .eq('employee_id', log.deviceUserId)
            .single();

        if (userError || !user) {
            console.log(`User with employee_id ${log.deviceUserId} not found or error:`, userError?.message);
            continue;
        }

        console.log(`Found user: ${user.name} (${user.id})`);

        // 2. Check if log exists
        const timestamp = new Date(log.recordTime).toISOString();
        const { data: existing } = await supabase
            .from('attendance_logs')
            .select('id')
            .eq('user_id', user.id)
            .eq('timestamp', timestamp)
            .single();

        if (existing) {
            console.log(`Log already exists for ${user.name} at ${timestamp}`);
            continue;
        }

        // 3. Insert Log
        const { error: insertError } = await supabase.from('attendance_logs').insert([{
            user_id: user.id,
            type: 'Check In', // Default
            timestamp: timestamp,
            location: 'Mock Device ' + log.ip,
            method: 'Fingerprint'
        }]);

        if (insertError) {
            console.error('Error inserting log:', insertError.message);
        } else {
            console.log(`Successfully inserted log for ${user.name}`);
            newCount++;
        }
    }

    console.log(`--- Sync Complete. New Logs Inserted: ${newCount} ---`);
}

// Check if we need to create a dummy user for testing
async function setupTestUser() {
    const { data: user } = await supabase.from('users').select('*').eq('employee_id', '1001').single();
    if (!user) {
        console.log('Creating test user 1001...');
        await supabase.from('users').insert([{
            employee_id: '1001',
            name: 'Test Employee 1',
            email: 'test1@example.com',
            password: 'hashedpassword', // In real app use bcrypt
            role: 'employee'
        }]);
    } else {
        console.log('Test user 1001 already exists.');
    }
}

(async () => {
    try {
        await setupTestUser();
        await testSync();
    } catch (e) {
        console.error('Test script failed:', e);
    }
})();
