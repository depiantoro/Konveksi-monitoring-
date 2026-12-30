import { TaskStatus } from './enums';
import type { Employee, EmployeePayrollSummary, Task, TaskAssignment } from './models';

/**
 * Per-completed-task payroll calculator (Option 2C):
 * total = max(0, (completedTasks * taskRateRupiah) + bonusRupiah - deductionRupiah)
 */
export function calculatePayroll(
  employee: Employee,
  tasks: Task[],
  assignments: TaskAssignment[]
): EmployeePayrollSummary {
  const completedTaskIds = new Set(
    tasks.filter((t) => t.status === TaskStatus.COMPLETED).map((t) => t.id)
  );

  const uniqueCompletedForEmployee = new Set(
    assignments
      .filter((a) => a.employeeId === employee.id && completedTaskIds.has(a.taskId))
      .map((a) => a.taskId)
  );

  const completedTaskCount = uniqueCompletedForEmployee.size;
  const baseWageRupiah = completedTaskCount * Math.max(0, employee.taskRateRupiah);
  const bonusRupiah = Math.max(0, employee.bonusRupiah);
  const deductionRupiah = Math.max(0, employee.deductionRupiah);
  const totalWageRupiah = Math.max(0, baseWageRupiah + bonusRupiah - deductionRupiah);

  return {
    employee,
    completedTaskCount,
    baseWageRupiah,
    bonusRupiah,
    deductionRupiah,
    totalWageRupiah,
  };
}

export function formatRupiah(amount: number): string {
  const formatted = new Intl.NumberFormat('id-ID').format(Math.round(amount));
  return `Rp ${formatted}`;
}

export function maskIdNumber(idNumber: string): string {
  const clean = idNumber.trim();
  if (!clean) return '-';
  if (clean.length <= 4) return '*'.repeat(clean.length);
  return '*'.repeat(clean.length - 4) + clean.slice(-4);
}
