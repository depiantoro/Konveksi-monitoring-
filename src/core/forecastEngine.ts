import { TaskStatus } from './enums';
import type { Department, Employee, Report, Task, TaskAssignment } from './models';

export interface DivisionForecast {
  departmentId: string;
  departmentName: string;
  activeTasks: number;
  completedTasks: number;
  overdueTasks: number;
  avgProgress: number;
  estimatedDaysToClear: number;
  delayRisk: 'Rendah' | 'Sedang' | 'Tinggi';
  recommendedHeadcount: number;
  currentHeadcount: number;
  confidenceLabel: string;
  note: string;
}

export interface ForecastSummary {
  overallDelayRisk: 'Rendah' | 'Sedang' | 'Tinggi';
  estimatedCompletionDays: number;
  projectedWeeklyTasks: number;
  dataQualityLabel: string;
  confidenceNote: string;
  divisions: DivisionForecast[];
}

/**
 * Local statistical baseline forecast (Master Plan v2.0 Fase 5B).
 * Uses transparent heuristics on existing task/report/employee history.
 * Never evaluates individual employees on a single metric.
 */
export function computeOperationalForecast(
  tasks: Task[],
  reports: Report[],
  departments: Department[],
  employees: Employee[],
  assignments: TaskAssignment[]
): ForecastSummary {
  const now = Date.now();
  const activeCount = tasks.filter((t) => t.status !== TaskStatus.COMPLETED).length;
  const overdueCount = tasks.filter((t) => t.status === TaskStatus.OVERDUE).length;
  const sampleSize = tasks.length + reports.length;

  const dataQualityLabel =
    sampleSize >= 20 ? 'Histori Cukup' : sampleSize >= 8 ? 'Histori Awal' : 'Baseline Terbatas';

  const divisions: DivisionForecast[] = departments.map((dept) => {
    const deptTasks = tasks.filter((t) => t.departmentId === dept.id);
    const active = deptTasks.filter((t) => t.status !== TaskStatus.COMPLETED);
    const completed = deptTasks.filter((t) => t.status === TaskStatus.COMPLETED);
    const overdue = deptTasks.filter((t) => t.status === TaskStatus.OVERDUE);
    const deptEmployees = employees.filter((e) => e.departmentId === dept.id && e.status === 'Aktif');
    const avgProgress =
      deptTasks.length > 0
        ? Math.round(deptTasks.reduce((sum, t) => sum + t.progressPercent, 0) / deptTasks.length)
        : 0;

    // Estimate days to clear remaining work assuming ~0.5 task/person/day baseline velocity
    const headcount = Math.max(1, deptEmployees.length);
    const remainingWorkUnits = active.reduce((sum, t) => sum + (100 - t.progressPercent) / 100, 0);
    const estimatedDaysToClear =
      active.length === 0 ? 0 : Math.max(1, Math.ceil((remainingWorkUnits / (headcount * 0.45))));

    const nearDeadline = active.filter((t) => t.dueAt - now < 24 * 60 * 60 * 1000).length;
    const riskScore = overdue.length * 2 + nearDeadline;
    const delayRisk: 'Rendah' | 'Sedang' | 'Tinggi' =
      riskScore >= 2 ? 'Tinggi' : riskScore === 1 || avgProgress < 40 ? 'Sedang' : 'Rendah';

    const recommendedHeadcount =
      active.length === 0 ? deptEmployees.length : Math.max(deptEmployees.length, Math.ceil(active.length / 1.5));

    const assignedCount = assignments.filter((a) =>
      active.some((t) => t.id === a.taskId)
    ).length;

    const note =
      overdue.length > 0
        ? `${overdue.length} tugas melewati tenggat. Pertimbangkan penjadwalan ulang atau dukungan tim.`
        : active.length === 0
          ? 'Seluruh tugas divisi selesai. Siap menerima beban kerja baru.'
          : `${active.length} tugas aktif dengan ${assignedCount} penugasan tercatat.`;

    return {
      departmentId: dept.id,
      departmentName: dept.name,
      activeTasks: active.length,
      completedTasks: completed.length,
      overdueTasks: overdue.length,
      avgProgress,
      estimatedDaysToClear,
      delayRisk,
      recommendedHeadcount,
      currentHeadcount: deptEmployees.length,
      confidenceLabel: deptTasks.length >= 4 ? 'Keyakinan Sedang' : 'Estimasi Awal',
      note,
    };
  });

  const overallDelayRisk: 'Rendah' | 'Sedang' | 'Tinggi' =
    overdueCount >= 2 || (activeCount > 0 && overdueCount / Math.max(1, activeCount) >= 0.35)
      ? 'Tinggi'
      : overdueCount === 1
        ? 'Sedang'
        : 'Rendah';

  const maxDivDays = divisions.reduce((m, d) => Math.max(m, d.estimatedDaysToClear), 0);
  const projectedWeeklyTasks = Math.max(activeCount, Math.round(tasks.length * 1.15));

  return {
    overallDelayRisk,
    estimatedCompletionDays: maxDivDays,
    projectedWeeklyTasks,
    dataQualityLabel,
    confidenceNote:
      'Prediksi dihitung lokal dari baseline histori tugas dan laporan. Gunakan sebagai bahan pertimbangan operasional, bukan penilaian individu karyawan.',
    divisions,
  };
}
