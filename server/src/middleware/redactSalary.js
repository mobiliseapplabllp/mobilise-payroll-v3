/**
 * Salary & PII Field Redaction Middleware
 * ========================================
 * Strips salary and PII fields from API responses for roles
 * that don't have viewSalary/viewPII permissions.
 *
 * Defense-in-depth: even if a route is accessible, the response
 * won't contain sensitive financial or personal data.
 *
 * Usage:
 *   const { redactSalary } = require('../middleware/redactSalary');
 *   router.get('/', authenticate, redactSalary, controller.getAll);
 */

const Permission = require('../models/Permission');

// Fields that contain salary/financial data
const SALARY_FIELDS = [
  'basicSalary', 'hra', 'conveyanceAndOthers', 'totalMonthlySalary',
  'tdsAmount', 'pfAmount', 'esicAmount', 'professionalTax',
  'grossEarnings', 'netPayable', 'totalDeductions',
  'pfEmployee', 'pfEmployer', 'esiEmployee', 'esiEmployer',
  'salaryRevisions', 'components', 'totalMonthly', 'totalAnnual',
  'pfWage', 'esiWage', 'grossSalary',
];

// Fields that contain personally identifiable information
const PII_FIELDS = [
  'pan', 'aadhaar', 'accountNumber', 'bankName', 'ifscCode', 'branchName',
  'mobile', 'dateOfBirth', 'fatherName', 'address',
];

// Roles that always get full access (bypass redaction)
const FULL_ACCESS_ROLES = ['SUPER_ADMIN', 'HR', 'FINANCE'];

/**
 * Recursively strip fields from an object or array of objects.
 */
function stripFields(data, fieldsToStrip) {
  if (Array.isArray(data)) {
    return data.map(item => stripFields(item, fieldsToStrip));
  }

  if (data && typeof data === 'object') {
    // Handle Mongoose documents (toObject/toJSON)
    const obj = data._doc ? { ...data._doc } : { ...data };

    for (const field of fieldsToStrip) {
      if (field in obj) {
        // Replace with redacted indicator instead of deleting
        // so the frontend knows the field exists but is restricted
        if (typeof obj[field] === 'number') {
          obj[field] = 0; // numbers → 0
        } else if (Array.isArray(obj[field])) {
          obj[field] = []; // arrays → empty
        } else {
          obj[field] = '••••••'; // strings → masked
        }
      }
    }

    // Handle _doc for Mongoose lean queries
    if (data._doc) {
      for (const field of fieldsToStrip) {
        if (field in data._doc) {
          if (typeof data._doc[field] === 'number') {
            data._doc[field] = 0;
          } else if (Array.isArray(data._doc[field])) {
            data._doc[field] = [];
          } else {
            data._doc[field] = '••••••';
          }
        }
      }
    }

    return obj;
  }

  return data;
}

/**
 * Middleware: Intercepts res.json() to strip salary fields
 */
function redactSalary(req, res, next) {
  const role = req.user?.role;

  // Full-access roles skip redaction entirely
  if (FULL_ACCESS_ROLES.includes(role)) return next();

  const originalJson = res.json.bind(res);

  res.json = function(body) {
    if (!body) return originalJson(body);

    // Determine which fields to strip
    let fieldsToStrip = [...SALARY_FIELDS]; // Always strip salary for non-privileged roles

    // Also strip PII for roles without PII access
    if (role === 'DEVELOPER' || role === 'MANAGER') {
      fieldsToStrip = [...fieldsToStrip, ...PII_FIELDS];
    }

    // Handle standard API response shape: { data: ... } or { employees: [...] }
    if (body.data) {
      body.data = stripFields(body.data, fieldsToStrip);
    } else if (body.employees) {
      body.employees = stripFields(body.employees, fieldsToStrip);
    } else if (body.employee) {
      body.employee = stripFields(body.employee, fieldsToStrip);
    } else if (Array.isArray(body)) {
      body = stripFields(body, fieldsToStrip);
    }

    // Add a flag so the frontend knows this response was redacted
    if (typeof body === 'object' && !Array.isArray(body)) {
      body._redacted = true;
      body._redactedFields = fieldsToStrip.length;
    }

    return originalJson(body);
  };

  next();
}

/**
 * Async middleware: Uses Permission model for fine-grained control
 * Falls back to role-based check if Permission check fails
 */
async function redactByPermission(req, res, next) {
  const role = req.user?.role;

  if (FULL_ACCESS_ROLES.includes(role)) return next();

  try {
    const canViewSalary = await Permission.check(role, 'employees', 'viewSalary');
    const canViewPII = await Permission.check(role, 'employees', 'viewPII');

    if (canViewSalary && canViewPII) return next();

    const originalJson = res.json.bind(res);
    res.json = function(body) {
      if (!body) return originalJson(body);

      let fieldsToStrip = [];
      if (!canViewSalary) fieldsToStrip.push(...SALARY_FIELDS);
      if (!canViewPII) fieldsToStrip.push(...PII_FIELDS);

      if (body.data) body.data = stripFields(body.data, fieldsToStrip);
      else if (body.employees) body.employees = stripFields(body.employees, fieldsToStrip);
      else if (body.employee) body.employee = stripFields(body.employee, fieldsToStrip);
      else if (Array.isArray(body)) body = stripFields(body, fieldsToStrip);

      return originalJson(body);
    };
  } catch {
    // Fallback to simple role-based redaction
    return redactSalary(req, res, next);
  }

  next();
}

module.exports = { redactSalary, redactByPermission, SALARY_FIELDS, PII_FIELDS };
