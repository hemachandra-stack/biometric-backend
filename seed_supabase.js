const supabase = require('./config/supabaseClient');
const bcrypt = require('bcryptjs');

const seedAdmin = async () => {
    const email = 'admin@example.com';
    const password = 'password123';

    // Check if admin exists
    const { data: existingUser, error: findError } = await supabase
        .from('users')
        .select('*')
        .eq('email', email)
        .single();

    if (existingUser) {
        console.log('Admin already exists');
        return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const { data, error } = await supabase
        .from('users')
        .insert([
            {
                name: 'Admin User',
                email,
                password: hashedPassword,
                employee_id: 'ADM001',
                role: 'admin',
                fingerprint_enabled: true
            }
        ])
        .select();

    if (error) {
        console.error('Error creating admin:', error.message);
    } else {
        console.log('Admin user created successfully');
        console.log('Email:', email);
        console.log('Password:', password);
    }
};

seedAdmin();
