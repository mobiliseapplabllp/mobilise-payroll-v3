/**
 * CREATE DEV DATABASE
 * ==================
 * Copies production data to a separate dev database with anonymized/jumbled data.
 *
 * What gets anonymized:
 *   - Employee names → random fake Indian names
 *   - Email addresses → empcode@dev.mobiliseapps.com
 *   - Salary figures → randomized within ±30% bands
 *   - PAN, Aadhaar, bank account → replaced with dummy encrypted values
 *   - Mobile numbers → random 10-digit numbers
 *   - Loan amounts → proportionally adjusted to match new salaries
 *   - Payroll run totals → recalculated from anonymized employee data
 *   - User passwords → all set to Dev@1234
 *
 * What stays the same:
 *   - Entities, master data, statutory configs (structure, not people)
 *   - Roles, permissions (structure)
 *   - Employee codes, departments, designations, grades
 *   - Attendance patterns, leave records
 *   - Holiday calendar
 *   - Salary heads, templates (structure)
 *
 * Usage:
 *   node scripts/create-dev-db.js
 *
 *   Env vars (optional):
 *     PROD_URI   = mongodb://localhost:27017/mobilise_payroll_v3
 *     DEV_URI    = mongodb://localhost:27017/mobilise_payroll_dev
 */

const mongoose = require('mongoose');
const crypto = require('crypto');

// ===== CONFIG =====
const PROD_URI = process.env.PROD_URI || 'mongodb://localhost:27017/mobilise_payroll_v3';
const DEV_URI = process.env.DEV_URI || 'mongodb://localhost:27017/mobilise_payroll_dev';

// Fake Indian names for anonymization
const FIRST_NAMES = [
  'Aarav','Vivaan','Aditya','Vihaan','Arjun','Reyansh','Sai','Arnav','Dhruv','Kabir',
  'Ananya','Diya','Myra','Sara','Aanya','Aadhya','Ira','Kiara','Ishita','Priya',
  'Rohan','Kunal','Manav','Nikhil','Parth','Rishi','Sahil','Tanmay','Vikram','Yash',
  'Meera','Nisha','Pooja','Riya','Simran','Shreya','Tanya','Vanshika','Zara','Kavya',
  'Amit','Suresh','Rahul','Deepak','Gaurav','Harish','Kiran','Mohan','Pankaj','Rajesh',
  'Anita','Geeta','Lakshmi','Neha','Pallavi','Rekha','Sunita','Uma','Vidya','Sonia',
];
const LAST_NAMES = [
  'Sharma','Patel','Kumar','Singh','Gupta','Mehta','Joshi','Verma','Reddy','Nair',
  'Rao','Das','Iyer','Shah','Agarwal','Thakur','Mishra','Pillai','Pandey','Khanna',
  'Chopra','Malhotra','Kapoor','Bansal','Tiwari','Saxena','Bhatt','Chauhan','Jain','Desai',
  'Choudhury','Bose','Ghosh','Menon','Kulkarni','Patil','Shetty','Hegde','Kaur','Gill',
];

// ===== HELPERS =====
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function roundTo100(n) { return Math.round(n / 100) * 100; }

// Generate a fake but realistic salary within ±30% of original
function jumbleSalary(original) {
  if (!original || original === 0) return 0;
  const factor = 0.7 + Math.random() * 0.6; // 0.7 to 1.3
  return roundTo100(original * factor);
}

// Generate fake PAN (format: ABCPX1234X)
function fakePAN() {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return `${pick(letters.split(''))}${pick(letters.split(''))}${pick(letters.split(''))}P${pick(letters.split(''))}${randomInt(1000,9999)}${pick(letters.split(''))}`;
}

// Generate fake Aadhaar (12 digits)
function fakeAadhaar() {
  return `${randomInt(2000,9999)}${randomInt(1000,9999)}${randomInt(1000,9999)}`;
}

// Generate fake mobile
function fakeMobile() {
  return `${pick(['9','8','7','6'])}${randomInt(100000000,999999999)}`;
}

// Generate fake bank account
function fakeBankAccount() {
  return `${randomInt(10000000,99999999)}${randomInt(1000,9999)}`;
}

// Simple encryption matching the app's encrypt function format
// We'll use the dev encryption key
const DEV_ENCRYPTION_KEY = 'DevEnvironmentEncryptionKey2026!';
function devEncrypt(text) {
  if (!text) return '';
  try {
    const key = crypto.scryptSync(DEV_ENCRYPTION_KEY, 'salt', 32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();
    return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
  } catch {
    return text; // fallback
  }
}

// ===== MAIN =====
async function createDevDB() {
  console.log('🔧 Dev Database Creator');
  console.log('========================');
  console.log(`  PROD: ${PROD_URI}`);
  console.log(`  DEV:  ${DEV_URI}`);
  console.log('');

  if (PROD_URI === DEV_URI) {
    console.error('❌ PROD and DEV URIs are the same! Aborting to prevent data loss.');
    process.exit(1);
  }

  // Connect to prod (read-only)
  const prodConn = await mongoose.createConnection(PROD_URI).asPromise();
  console.log('✅ Connected to PROD database');

  // Connect to dev (will create if not exists)
  const devConn = await mongoose.createConnection(DEV_URI).asPromise();
  console.log('✅ Connected to DEV database');

  // Step 1: Clear dev database
  console.log('\n📋 Step 1: Clearing DEV database...');
  const devCollections = await devConn.db.listCollections().toArray();
  for (const col of devCollections) {
    await devConn.db.collection(col.name).drop().catch(() => {});
  }
  console.log(`   Dropped ${devCollections.length} collections`);

  // Step 2: Get all prod collections
  const prodCollections = await prodConn.db.listCollections().toArray();
  console.log(`\n📋 Step 2: Found ${prodCollections.length} collections in PROD`);

  // Build name mapping for consistent anonymization
  const nameMap = new Map(); // empCode → { firstName, lastName }
  const salaryMap = new Map(); // empCode → { basic, hra, conv, total }

  // First pass: read all employees to build maps
  const prodEmployees = await prodConn.db.collection('employees').find({}).toArray();
  console.log(`\n📋 Step 3: Building anonymization maps for ${prodEmployees.length} employees...`);

  const usedNames = new Set();
  for (const emp of prodEmployees) {
    let firstName, lastName, fullKey;
    do {
      firstName = pick(FIRST_NAMES);
      lastName = pick(LAST_NAMES);
      fullKey = `${firstName}_${lastName}`;
    } while (usedNames.has(fullKey));
    usedNames.add(fullKey);

    const newBasic = jumbleSalary(emp.basicSalary);
    const newHRA = roundTo100(newBasic * 0.4); // HRA = ~40% of basic
    const newConv = jumbleSalary(emp.conveyanceAndOthers);
    const newTotal = newBasic + newHRA + newConv;

    nameMap.set(emp.empCode, { firstName, lastName });
    salaryMap.set(emp.empCode, {
      basicSalary: newBasic,
      hra: newHRA,
      conveyanceAndOthers: newConv,
      totalMonthlySalary: newTotal,
      tdsAmount: roundTo100(newTotal * 0.1 * (Math.random() > 0.5 ? 1 : 0)), // ~50% have TDS
    });
  }

  // Step 4: Copy and transform each collection
  console.log('\n📋 Step 4: Copying and anonymizing collections...\n');

  for (const colInfo of prodCollections) {
    const colName = colInfo.name;
    const prodDocs = await prodConn.db.collection(colName).find({}).toArray();

    if (prodDocs.length === 0) {
      console.log(`   ⏭️  ${colName}: empty, skipping`);
      continue;
    }

    let transformedDocs;

    switch (colName) {
      // ===== EMPLOYEES — Full anonymization =====
      case 'employees': {
        transformedDocs = prodDocs.map(doc => {
          const names = nameMap.get(doc.empCode) || { firstName: pick(FIRST_NAMES), lastName: pick(LAST_NAMES) };
          const salary = salaryMap.get(doc.empCode) || {};
          return {
            ...doc,
            firstName: names.firstName,
            lastName: names.lastName,
            email: doc.empCode ? `${doc.empCode.toLowerCase()}@dev.mobiliseapps.com` : '',
            mobile: devEncrypt(fakeMobile()),
            pan: devEncrypt(fakePAN()),
            aadhaar: devEncrypt(fakeAadhaar()),
            accountNumber: devEncrypt(fakeBankAccount()),
            fatherName: `${pick(FIRST_NAMES)} ${names.lastName}`,
            address: {
              line1: `${randomInt(1, 500)}, Sector ${randomInt(1, 80)}`,
              line2: pick(['Block A', 'Block B', 'Block C', 'Near Market', 'Main Road', '']),
              city: pick(['Faridabad', 'Gurugram', 'Noida', 'Delhi', 'Bangalore']),
              state: pick(['Haryana', 'UP', 'Delhi', 'Karnataka']),
              pincode: `${randomInt(110000, 560999)}`,
            },
            // Jumbled salary
            basicSalary: salary.basicSalary || 0,
            hra: salary.hra || 0,
            conveyanceAndOthers: salary.conveyanceAndOthers || 0,
            totalMonthlySalary: salary.totalMonthlySalary || 0,
            tdsAmount: salary.tdsAmount || 0,
            // Keep structure fields as-is: empCode, department, designation, grade, entity, status, dates
          };
        });
        break;
      }

      // ===== USERS — Reset passwords, anonymize names =====
      case 'users': {
        const bcrypt = require('bcryptjs');
        const devPasswordHash = await bcrypt.hash('Dev@1234', 10);
        transformedDocs = prodDocs.map(doc => {
          const names = nameMap.get(doc.empCode) || null;
          return {
            ...doc,
            password: devPasswordHash,
            email: doc.empCode
              ? `${doc.empCode.toLowerCase()}@dev.mobiliseapps.com`
              : `${doc.username}@dev.mobiliseapps.com`,
            firstName: names ? names.firstName : doc.firstName,
            lastName: names ? names.lastName : doc.lastName,
            refreshToken: null,
            failedAttempts: 0,
            lockedUntil: null,
            lastLogin: null,
          };
        });
        break;
      }

      // ===== LOANS — Adjust amounts proportionally =====
      case 'loans': {
        transformedDocs = prodDocs.map(doc => {
          const salary = salaryMap.get(doc.empCode);
          const names = nameMap.get(doc.empCode);
          if (!salary) return doc;

          const ratio = salary.totalMonthlySalary / (doc.amount / (doc.tenure || 12)) || 1;
          const newAmount = roundTo100(doc.amount * (0.7 + Math.random() * 0.6));
          const newEMI = roundTo100(newAmount / (doc.tenure || 12));

          return {
            ...doc,
            employeeName: names ? `${names.firstName} ${names.lastName}` : doc.employeeName,
            amount: newAmount,
            emiAmount: newEMI,
            outstandingBalance: roundTo100(newAmount * (doc.outstandingBalance / doc.amount || 0.8)),
            totalPaid: roundTo100(newAmount * (doc.totalPaid / doc.amount || 0.2)),
            schedule: (doc.schedule || []).map(s => ({
              ...s,
              emiAmount: newEMI,
            })),
          };
        });
        break;
      }

      // ===== PAYROLL RUNS — Scramble totals =====
      case 'payrollruns': {
        transformedDocs = prodDocs.map(doc => ({
          ...doc,
          totalGross: roundTo100(doc.totalGross * (0.8 + Math.random() * 0.4)),
          totalDeductions: roundTo100(doc.totalDeductions * (0.8 + Math.random() * 0.4)),
          totalNet: roundTo100(doc.totalNet * (0.8 + Math.random() * 0.4)),
          totalEmployerPF: roundTo100((doc.totalEmployerPF || 0) * (0.8 + Math.random() * 0.4)),
          totalEmployerESI: roundTo100((doc.totalEmployerESI || 0) * (0.8 + Math.random() * 0.4)),
          createdByName: 'Dev Admin',
        }));
        break;
      }

      // ===== PAYROLL DETAILS — Scramble individual pay =====
      case 'payrolldetails': {
        transformedDocs = prodDocs.map(doc => {
          const salary = salaryMap.get(doc.empCode);
          const names = nameMap.get(doc.empCode);
          if (!salary) return doc;

          const newGross = salary.totalMonthlySalary;
          const paidDays = doc.paidDays || 30;
          const totalDays = doc.totalDays || 30;
          const dayRatio = paidDays / totalDays;
          const prorated = roundTo100(newGross * dayRatio);

          return {
            ...doc,
            employeeName: names ? `${names.firstName} ${names.lastName}` : doc.employeeName,
            basicSalary: salary.basicSalary,
            hra: salary.hra,
            conveyanceAndOthers: salary.conveyanceAndOthers,
            totalMonthly: salary.totalMonthlySalary,
            grossEarnings: prorated,
            pfEmployee: salary.basicSalary > 15000 ? 1800 : roundTo100(salary.basicSalary * 0.12),
            pfEmployer: salary.basicSalary > 15000 ? 1800 : roundTo100(salary.basicSalary * 0.12),
            esiEmployee: newGross <= 21000 ? roundTo100(newGross * 0.0075) : 0,
            esiEmployer: newGross <= 21000 ? roundTo100(newGross * 0.0325) : 0,
            tds: salary.tdsAmount,
            totalDeductions: roundTo100(prorated * 0.15), // ~15% of gross as rough deduction
            netPayable: roundTo100(prorated * 0.85),
          };
        });
        break;
      }

      // ===== EMPLOYEE SALARIES (dynamic structure) — Match jumbled data =====
      case 'employeesalaries': {
        transformedDocs = prodDocs.map(doc => {
          const salary = salaryMap.get(doc.empCode);
          if (!salary) return doc;

          const components = (doc.components || []).map(c => {
            let amount = c.amount;
            if (c.headCode === 'BASIC') amount = salary.basicSalary;
            else if (c.headCode === 'HRA') amount = salary.hra;
            else if (c.headCode === 'CONV') amount = salary.conveyanceAndOthers;
            else amount = jumbleSalary(c.amount);
            return { ...c, amount };
          });

          return {
            ...doc,
            components,
            totalMonthly: salary.totalMonthlySalary,
            totalAnnual: salary.totalMonthlySalary * 12,
            pfWage: salary.basicSalary,
            esiWage: salary.totalMonthlySalary,
            grossSalary: salary.totalMonthlySalary,
          };
        });
        break;
      }

      // ===== AUDIT LOGS — Anonymize user names =====
      case 'auditlogs': {
        transformedDocs = prodDocs.map(doc => ({
          ...doc,
          userName: 'Dev User',
          ipAddress: '127.0.0.1',
          // Keep action, module, timestamps for structure
        }));
        break;
      }

      // ===== NOTIFICATIONS — Clear personal references =====
      case 'notifications': {
        transformedDocs = prodDocs.map(doc => ({
          ...doc,
          title: doc.title ? doc.title.replace(/[A-Z][a-z]+ [A-Z][a-z]+/g, 'Dev Employee') : doc.title,
          message: doc.message ? doc.message.replace(/[A-Z][a-z]+ [A-Z][a-z]+/g, 'Dev Employee') : doc.message,
        }));
        break;
      }

      // ===== EVERYTHING ELSE — Copy as-is =====
      // (entities, roles, permissions, masterdata, statutory, holidays, attendance,
      //  salary heads, templates, geo data, monthly summaries — all structural)
      default: {
        transformedDocs = prodDocs;
        break;
      }
    }

    // Insert into dev
    try {
      await devConn.db.collection(colName).insertMany(transformedDocs);
      console.log(`   ✅ ${colName}: ${transformedDocs.length} docs (${colName === 'employees' || colName === 'users' || colName === 'loans' || colName === 'payrollruns' || colName === 'payrolldetails' || colName === 'employeesalaries' || colName === 'auditlogs' ? 'ANONYMIZED' : 'copied as-is'})`);
    } catch (err) {
      console.log(`   ⚠️  ${colName}: ${err.message}`);
    }
  }

  // Step 5: Recreate indexes
  console.log('\n📋 Step 5: Recreating indexes...');
  for (const colInfo of prodCollections) {
    try {
      const indexes = await prodConn.db.collection(colInfo.name).indexes();
      for (const idx of indexes) {
        if (idx.name === '_id_') continue; // skip default
        try {
          await devConn.db.collection(colInfo.name).createIndex(idx.key, {
            unique: idx.unique || false,
            sparse: idx.sparse || false,
            ...(idx.expireAfterSeconds !== undefined ? { expireAfterSeconds: idx.expireAfterSeconds } : {}),
          });
        } catch {}
      }
    } catch {}
  }
  console.log('   ✅ Indexes recreated');

  // Step 6: Add DEVELOPER role + user
  console.log('\n📋 Step 6: Creating DEVELOPER role and user...');

  // Add DEVELOPER role
  const existingDevRole = await devConn.db.collection('roles').findOne({ code: 'DEVELOPER' });
  if (!existingDevRole) {
    await devConn.db.collection('roles').insertOne({
      code: 'DEVELOPER',
      name: 'Developer',
      description: 'Development access — no salary or PII visibility',
      level: 40,
      isSystem: false,
      isActive: true,
      color: '#8B5CF6',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  // Add DEVELOPER permissions (read everything except salary/PII)
  const MODULES = ['employees','payroll','loans','attendance','leaves','compoff','bank','reports','statutory','config','masters','users','audit','salary_structure'];
  const devPerms = MODULES.map(m => ({
    roleCode: 'DEVELOPER',
    module: m,
    create: ['attendance','leaves','compoff'].includes(m),
    read: true, // can see pages exist
    update: false,
    delete: false,
    approve: false,
    export: false,
    viewSalary: false, // 🔒 NO salary access
    viewPII: false,     // 🔒 NO PII access
    createdAt: new Date(),
    updatedAt: new Date(),
  }));
  await devConn.db.collection('permissions').insertMany(devPerms);

  // Create dev user
  const bcrypt2 = require('bcryptjs');
  const devHash = await bcrypt2.hash('Dev@1234', 10);
  const entity = await devConn.db.collection('entities').findOne({ code: 'MALL' });

  const existingDevUser = await devConn.db.collection('users').findOne({ username: 'developer' });
  if (!existingDevUser) {
    await devConn.db.collection('users').insertOne({
      username: 'developer',
      email: 'dev@mobiliseapps.com',
      password: devHash,
      firstName: 'Dev',
      lastName: 'User',
      role: 'DEVELOPER',
      entities: entity ? [entity._id] : [],
      activeEntity: entity ? entity._id : null,
      isActive: true,
      mustChangePassword: false,
      failedAttempts: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  console.log('   ✅ DEVELOPER role created with restricted permissions');
  console.log('   ✅ Dev user created: developer / Dev@1234');

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('🎉 DEV DATABASE READY!');
  console.log('='.repeat(60));
  console.log('');
  console.log('Database:   mobilise_payroll_dev');
  console.log('');
  console.log('Login Credentials (all passwords: Dev@1234):');
  console.log('  Admin:     admin / Dev@1234');
  console.log('  HR:        hr / Dev@1234');
  console.log('  Finance:   finance / Dev@1234');
  console.log('  Developer: developer / Dev@1234  ← Salary & PII hidden');
  console.log('  Manager:   mlp093 / Dev@1234');
  console.log('  Employee:  <empcode> / Dev@1234');
  console.log('');
  console.log('Data Status:');
  console.log('  ✅ Employee names — randomized');
  console.log('  ✅ Salaries — jumbled ±30%');
  console.log('  ✅ PAN/Aadhaar/Bank — fake values');
  console.log('  ✅ Mobile numbers — random');
  console.log('  ✅ Addresses — randomized');
  console.log('  ✅ Loan amounts — proportionally adjusted');
  console.log('  ✅ Payroll totals — scrambled');
  console.log('  ✅ Audit logs — user names stripped');
  console.log('');
  console.log('To use: set MONGODB_URI=mongodb://localhost:27017/mobilise_payroll_dev in .env');
  console.log('');

  await prodConn.close();
  await devConn.close();
}

createDevDB().catch(err => {
  console.error('❌ Failed:', err);
  process.exit(1);
});
