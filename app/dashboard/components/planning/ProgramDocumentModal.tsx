"use client";

import clsx from "clsx";
import { LuFileText, LuPrinter, LuX } from "react-icons/lu";
import type { PreventiveProgramMetrics, ProgramActivity } from "@/types/preventiveProgram";

interface Props {
  activities: ProgramActivity[];
  metrics: PreventiveProgramMetrics;
  companyName: string;
  responsiblePerson: string;
  objective: string;
  scope: string;
  year: string;
  onClose: () => void;
}

/** "Ver programa": the full program as a printable document. */
export default function ProgramDocumentModal({ activities, metrics, companyName, responsiblePerson, objective, scope, year, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-10 shadow-lg border border-gray-100 max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Barra de Acciones del Documento */}
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-gray-200 print:hidden">
          <div className="flex items-center gap-2 text-teal-800 font-bold text-xs">
            <LuFileText className="w-4 h-4 text-teal-600" />
            <span>Vista Documento Oficial • LifeOn Risk Management</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            >
              <LuPrinter className="w-3.5 h-3.5" />
              <span>Imprimir / Guardar PDF</span>
            </button>
            <button
              type="button"
              onClick={() => onClose()}
              className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg cursor-pointer"
            >
              <LuX className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* CONTENIDO TIPO DOCUMENTO CORPORATIVO */}
        <div className="space-y-6 text-gray-800 text-xs leading-relaxed">
          {/* Encabezado Corporativo */}
          <div className="p-6 bg-gray-50 rounded-2xl border border-gray-200 text-center space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-teal-700 block">
              Documento Oficial de Planificación Anual
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
              PROGRAMA DE TRABAJO EN GESTIÓN DE RIESGOS LABORALES
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-gray-200 text-left text-xs">
              <div>
                <span className="text-[10px] text-gray-400 block font-semibold uppercase">Empresa</span>
                <strong className="text-gray-900">{companyName}</strong>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 block font-semibold uppercase">Período</span>
                <strong className="text-gray-900">{year}</strong>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 block font-semibold uppercase">Responsable General</span>
                <strong className="text-gray-900">{responsiblePerson}</strong>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 block font-semibold uppercase">Fecha de Elaboración</span>
                <strong className="text-gray-900">Enero 2026 (Actualizado)</strong>
              </div>
            </div>
          </div>

          {/* 1. Objetivo */}
          <div>
            <h3 className="text-sm font-bold text-gray-950 uppercase tracking-wider mb-1.5 border-b border-gray-200 pb-1">
              1. Objetivo
            </h3>
            <p className="text-gray-600 leading-relaxed">
              {objective}
            </p>
          </div>

          {/* 2. Alcance */}
          <div>
            <h3 className="text-sm font-bold text-gray-950 uppercase tracking-wider mb-1.5 border-b border-gray-200 pb-1">
              2. Alcance
            </h3>
            <p className="text-gray-600 leading-relaxed">
              {scope}
            </p>
          </div>

          {/* 3. Responsabilidades */}
          <div>
            <h3 className="text-sm font-bold text-gray-950 uppercase tracking-wider mb-1.5 border-b border-gray-200 pb-1">
              3. Responsabilidades
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-gray-600">
              <li><strong>Alta Dirección / Gerencia:</strong> Proveer los recursos humanos, técnicos y financieros necesarios y ejercer un liderazgo preventivo visible.</li>
              <li><strong>Línea de Mando / Supervisores:</strong> Ejecutar, controlar y verificar en terreno las actividades preventivas y el cumplimiento de medidas de control crítico.</li>
              <li><strong>Asesoría en Prevención de Riesgos:</strong> Coordinar la planificación, auditar cumplimiento, gestionar evidencias y asesorar técnicamente a los comités y jefaturas.</li>
              <li><strong>Comité Paritario (CPHS):</strong> Fiscalizar medidas preventivas, investigar incidentes y promover la participación de los trabajadores.</li>
              <li><strong>Trabajadores:</strong> Cumplir rigurosamente con los procedimientos de trabajo seguro, uso obligatorio de EPP y reporte inmediato de peligros.</li>
            </ul>
          </div>

          {/* 4. Programa Anual de Actividades */}
          <div>
            <h3 className="text-sm font-bold text-gray-950 uppercase tracking-wider mb-2 border-b border-gray-200 pb-1">
              4. Programa Anual de Actividades ({activities.length} Actividades)
            </h3>
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold text-[10px] uppercase">
                    <th className="py-2.5 px-2 text-center">N°</th>
                    <th className="py-2.5 px-2">Código</th>
                    <th className="py-2.5 px-2">Categoría</th>
                    <th className="py-2.5 px-2">Actividad</th>
                    <th className="py-2.5 px-2">Responsable</th>
                    <th className="py-2.5 px-2">Periodicidad</th>
                    <th className="py-2.5 px-2">Inicio</th>
                    <th className="py-2.5 px-2">Término</th>
                    <th className="py-2.5 px-2">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {activities.map((act, index) => (
                    <tr key={act.id} className="hover:bg-gray-50/50">
                      <td className="py-2 px-2 text-center text-gray-400 font-mono">{index + 1}</td>
                      <td className="py-2 px-2 font-mono font-bold text-teal-800">{act.code || "-"}</td>
                      <td className="py-2 px-2 text-gray-600 font-medium">{act.category}</td>
                      <td className="py-2 px-2 font-semibold text-gray-900">{act.name}</td>
                      <td className="py-2 px-2 text-gray-700">{act.responsibleUserName || "-"}</td>
                      <td className="py-2 px-2 text-gray-600">{act.periodicity}</td>
                      <td className="py-2 px-2 font-mono text-[11px] text-gray-600">{act.startDate}</td>
                      <td className="py-2 px-2 font-mono text-[11px] text-gray-600">{act.endDate}</td>
                      <td className="py-2 px-2">
                        <span className={clsx(
                          "px-2 py-0.5 rounded text-[10px] font-bold",
                          act.status === "Cumplida" && "bg-emerald-100 text-emerald-800",
                          act.status === "En curso" && "bg-teal-100 text-teal-800",
                          act.status === "Pendiente" && "bg-gray-100 text-gray-700",
                          act.status === "Atrasada" && "bg-red-100 text-red-800"
                        )}>
                          {act.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5. Seguimiento */}
          <div>
            <h3 className="text-sm font-bold text-gray-950 uppercase tracking-wider mb-1.5 border-b border-gray-200 pb-1">
              5. Seguimiento y Control
            </h3>
            <p className="text-gray-600 leading-relaxed">
              El seguimiento del programa se realiza mediante revisiones sistemáticas mensuales en la plataforma LifeOn, constatando el porcentaje de ejecución de cada hito y la carga de registros verificables en formato digital.
            </p>
          </div>

          {/* 6. Indicadores */}
          <div>
            <h3 className="text-sm font-bold text-gray-950 uppercase tracking-wider mb-2 border-b border-gray-200 pb-1">
              6. Indicadores de Cumplimiento
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-center">
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                <span className="text-[10px] text-gray-500 font-bold uppercase block">Cumplimiento Global</span>
                <strong className="text-lg text-teal-800 font-bold">{metrics.compliancePercentage}%</strong>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                <span className="text-[10px] text-gray-500 font-bold uppercase block">Total Tareas</span>
                <strong className="text-lg text-gray-900 font-bold">{metrics.totalActivities}</strong>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                <span className="text-[10px] text-emerald-700 font-bold uppercase block">Cumplidas</span>
                <strong className="text-lg text-emerald-700 font-bold">{metrics.completedActivities}</strong>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                <span className="text-[10px] text-teal-700 font-bold uppercase block">En Curso</span>
                <strong className="text-lg text-teal-700 font-bold">{metrics.inProgressActivities}</strong>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                <span className="text-[10px] text-gray-500 font-bold uppercase block">Pendientes</span>
                <strong className="text-lg text-gray-700 font-bold">{metrics.pendingActivities}</strong>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
                <span className="text-[10px] text-red-700 font-bold uppercase block">Atrasadas</span>
                <strong className="text-lg text-red-700 font-bold">{metrics.overdueActivities}</strong>
              </div>
            </div>
          </div>

          {/* 7. Evidencias / Registros */}
          <div>
            <h3 className="text-sm font-bold text-gray-950 uppercase tracking-wider mb-1.5 border-b border-gray-200 pb-1">
              7. Evidencias y Registros
            </h3>
            <p className="text-gray-600 leading-relaxed">
              Todas las actividades contempladas disponen de respaldo trazable en la plataforma LifeOn, contando actualmente con un repositorio consolidado de <strong>{activities.reduce((acc, a) => acc + a.evidences.length, 0)} archivo(s) de evidencia</strong> (actas CPHS, registros de asistencia, informes de inspección técnica y fotografías de terreno).
            </p>
          </div>

          {/* 8. Estado General del Programa y Firmas */}
          <div className="pt-4 border-t border-gray-200">
            <h3 className="text-sm font-bold text-gray-950 uppercase tracking-wider mb-2">
              8. Estado General y Cierre
            </h3>
            <p className="text-gray-600 leading-relaxed mb-6">
              El Programa Anual de Trabajo se encuentra activo y sujeto a auditorías periódicas de conformidad legal y técnica. Las desviaciones detectadas son gestionadas oportunamente mediante medidas correctivas documentadas en el sistema.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-8 text-center text-xs">
              <div className="border-t border-gray-400 pt-2">
                <strong className="text-gray-900 block">{responsiblePerson}</strong>
                <span className="text-gray-500">Experto / Encargado de Prevención de Riesgos</span>
                <span className="text-[10px] text-gray-400 block mt-1">Elaborador y Administrador del Programa</span>
              </div>
              <div className="border-t border-gray-400 pt-2">
                <strong className="text-gray-900 block">Representante Legal / Gerencia</strong>
                <span className="text-gray-500">{companyName}</span>
                <span className="text-[10px] text-gray-400 block mt-1">Aprobación Corporativa</span>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 mt-6 border-t border-gray-200 flex justify-end print:hidden">
          <button
            type="button"
            onClick={() => onClose()}
            className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Entendido / Cerrar Documento
          </button>
        </div>
      </div>
    </div>
  );
}
