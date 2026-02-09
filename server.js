const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
// Some devices send data as raw text/plain
app.use(express.text({ type: 'text/*' }));

// Routes
const authRoutes = require('./routes/auth');
const attendanceRoutes = require('./routes/attendance');
const employeeRoutes = require('./routes/employees');
const deviceRoutes = require('./routes/device');
const zkDeviceRoutes = require('./routes/zk_device');

app.use('/api/auth', authRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/employees', employeeRoutes);
// Devices usually expect root level /iclock, so we mount it there or specific path
app.use('/iclock', deviceRoutes);
app.use('/api/device', zkDeviceRoutes);

app.get('/', (req, res) => {
    res.send('Biometric Management System API Running (Supabase Edition)');
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
