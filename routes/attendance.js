const express = require('express');
const router = express.Router();
const supabase = require('../config/supabaseClient');

// Middleware to verify Token
const auth = (req, res, next) => {
    const token = req.header('x-auth-token');
    if (!token) return res.status(401).json({ msg: 'No token, authorization denied' });

    try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (e) {
        res.status(400).json({ msg: 'Token is not valid' });
    }
};

// Check In / Out
router.post('/log', auth, async (req, res) => {
    try {
        const { type, location } = req.body;

        const { data, error } = await supabase
            .from('attendance_logs')
            .insert([
                {
                    user_id: req.user.id,
                    type,
                    location
                }
            ])
            .select();

        if (error) throw error;

        res.json(data[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get User Logs
router.get('/my-logs', auth, async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('attendance_logs')
            .select('*')
            .eq('user_id', req.user.id)
            .order('timestamp', { ascending: false });

        if (error) throw error;
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get All Logs (Admin)
router.get('/all', auth, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ msg: 'Access denied' });

    try {
        // Equivalent to populate: Join users table
        const { data, error } = await supabase
            .from('attendance_logs')
            .select('*, users(name, employee_id)')
            .order('timestamp', { ascending: false });

        if (error) throw error;

        // Flatten checks for frontend compatibility if needed, or keep as is.
        // Supabase returns { ..., users: { name: ... } }
        // Frontend expects: { ..., userId: { name: ... } } ?
        // Let's map it to match previous structure roughly
        const formattedData = data.map(log => ({
            ...log,
            userId: log.users // Renaming users object to userId to match old Mongoose populate
        }));

        res.json(formattedData);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
