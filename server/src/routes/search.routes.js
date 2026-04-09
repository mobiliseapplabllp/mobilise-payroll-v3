/**
 * Global Search Routes
 * ────────────────────
 * GET /api/search?q=<query> — Search across employees, payroll runs, loans
 * Backward-compatible: new route, no changes to existing ones.
 * Only searches non-encrypted fields for security.
 */
const express = require('express');
const router = express.Router();
const { authenticate, entityScope } = require('../middleware/auth');
const Employee = require('../models/Employee');
const { PayrollRun, Loan } = require('../models/Models');

router.get('/', authenticate, entityScope, async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q || q.length < 2) return res.json({ results: [] });

    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const entityFilter = req.entityFilter || {};
    const results = [];

    // Search employees (non-encrypted fields only)
    const employees = await Employee.find({
      ...entityFilter,
      status: { $ne: 'deleted' },
      $or: [
        { firstName: regex },
        { lastName: regex },
        { empCode: regex },
        { department: regex },
        { designation: regex },
        { email: regex },
      ],
    })
      .select('firstName lastName empCode department designation email _id')
      .limit(8)
      .lean();

    employees.forEach(e => results.push({
      type: 'employee',
      id: e._id,
      title: `${e.firstName} ${e.lastName}`,
      subtitle: `${e.empCode} • ${e.department || 'N/A'} • ${e.designation || ''}`.trim(),
      path: `/employees/view/${e._id}`,
    }));

    // Search payroll runs
    const payrollRuns = await PayrollRun.find({
      ...entityFilter,
      $or: [
        { month: regex },
        { status: regex },
      ],
    })
      .select('month year status totalNetPay employeeCount _id')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    payrollRuns.forEach(p => results.push({
      type: 'payroll',
      id: p._id,
      title: `Payroll: ${p.month} ${p.year}`,
      subtitle: `${p.status} • ${p.employeeCount || 0} employees`,
      path: '/payroll',
    }));

    // Search loans
    const loans = await Loan.find({
      ...entityFilter,
      $or: [
        { loanType: regex },
        { status: regex },
      ],
    })
      .populate('employee', 'firstName lastName empCode')
      .select('loanType amount status employee _id')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    loans.forEach(l => results.push({
      type: 'loan',
      id: l._id,
      title: `${l.loanType}: ₹${(l.amount || 0).toLocaleString()}`,
      subtitle: l.employee ? `${l.employee.firstName} ${l.employee.lastName} (${l.employee.empCode}) • ${l.status}` : l.status,
      path: '/loans',
    }));

    res.json({ results: results.slice(0, 15) });
  } catch (err) {
    console.error('Search error:', err.message);
    res.status(500).json({ error: 'Search failed', results: [] });
  }
});

module.exports = router;
