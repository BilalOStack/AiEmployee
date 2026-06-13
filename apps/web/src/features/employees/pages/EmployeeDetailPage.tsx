import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  FileText,
  History,
  Mail,
  Pencil,
  Phone,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermissions } from '@/stores/auth-store';
import { PERMISSIONS } from '@worksphere/shared';
import type { EmployeeStatus } from '@worksphere/shared';
import {
  useEmployee,
  useEmployeeDocuments,
  useEmployeeHistory,
  useDeleteDocument,
  useUploadDocument,
} from '../api';
import EmployeeFormDialog from '../components/EmployeeFormDialog';

const STATUS_BADGE: Record<EmployeeStatus, 'default' | 'secondary' | 'warning' | 'destructive'> = {
  active: 'default',
  on_leave: 'warning',
  suspended: 'destructive',
  terminated: 'secondary',
};

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = usePermissions();
  const [editing, setEditing] = useState(false);

  const { data: employee, isLoading } = useEmployee(id!);
  const { data: history } = useEmployeeHistory(id!);
  const { data: documents } = useEmployeeDocuments(id!);
  const deleteMutation = useDeleteDocument(id!);
  const uploadMutation = useUploadDocument(id!);

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-48" />
        <div className="flex gap-4">
          <Skeleton className="h-20 w-20 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
      </div>
    );
  }

  if (!employee) return <p className="text-muted-foreground">Employee not found.</p>;

  const fullName = `${employee.firstName} ${employee.lastName}`;
  const initials = `${employee.firstName[0] ?? ''}${employee.lastName[0] ?? ''}`.toUpperCase();

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('name', file.name);
    fd.append('category', 'other');
    uploadMutation.mutate(fd);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Back + actions */}
      <div className="flex items-center justify-between">
        <Link to="/employees" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All employees
        </Link>
        {can(PERMISSIONS.EMPLOYEE_UPDATE) && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
          </Button>
        )}
      </div>

      {/* Header card */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-start sm:gap-6">
          <Avatar className="h-20 w-20 shrink-0">
            <AvatarImage src={employee.avatarUrl ?? undefined} />
            <AvatarFallback className="text-2xl">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold">{fullName}</h1>
              <Badge variant={STATUS_BADGE[employee.status]} className="capitalize">
                {employee.status.replace('_', ' ')}
              </Badge>
            </div>
            <p className="text-muted-foreground">{employee.jobTitle}</p>
            {employee.departmentName && (
              <p className="text-sm text-muted-foreground">{employee.departmentName}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{employee.email}</span>
              {employee.phone && <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{employee.phone}</span>}
              <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />Hired {new Date(employee.hireDate).toLocaleDateString()}</span>
              <span className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">{employee.employeeCode}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview"><Briefcase className="mr-1.5 h-3.5 w-3.5" />Overview</TabsTrigger>
          <TabsTrigger value="history"><History className="mr-1.5 h-3.5 w-3.5" />History</TabsTrigger>
          <TabsTrigger value="documents"><FileText className="mr-1.5 h-3.5 w-3.5" />Documents</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Employment</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Type</span><span className="capitalize font-medium">{employee.employmentType.replace('_', ' ')}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Hire date</span><span className="font-medium">{new Date(employee.hireDate).toLocaleDateString()}</span></div>
                {employee.terminationDate && (
                  <div className="flex justify-between"><span className="text-muted-foreground">Termination</span><span className="font-medium text-destructive">{new Date(employee.terminationDate).toLocaleDateString()}</span></div>
                )}
              </CardContent>
            </Card>

            {employee.salary && (
              <Card>
                <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Salary</CardTitle></CardHeader>
                <CardContent className="text-sm space-y-2">
                  <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span className="font-medium">{employee.salary.currency} {employee.salary.amount.toLocaleString()} / {employee.salary.period}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Effective</span><span className="font-medium">{new Date(employee.salary.effectiveDate).toLocaleDateString()}</span></div>
                </CardContent>
              </Card>
            )}
          </div>

          {(employee.skills?.length ?? 0) > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">Skills</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {employee.skills.map((skill) => (
                  <Badge key={skill} variant="secondary">{skill}</Badge>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* History */}
        <TabsContent value="history" className="mt-4">
          <Card>
            <CardContent className="pt-4">
              {!history || history.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No history entries yet.</p>
              ) : (
                <div className="relative space-y-4 pl-6 before:absolute before:left-2 before:top-2 before:h-[calc(100%-16px)] before:w-px before:bg-border">
                  {history.map((entry) => (
                    <div key={entry.id} className="relative">
                      <span className="absolute -left-[1.375rem] top-1 h-2.5 w-2.5 rounded-full border-2 border-primary bg-background" />
                      <p className="font-medium text-sm">{entry.title}</p>
                      <p className="text-xs text-muted-foreground">{entry.description}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{new Date(entry.effectiveDate).toLocaleDateString()}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Documents */}
        <TabsContent value="documents" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">Documents</CardTitle>
              {can(PERMISSIONS.EMPLOYEE_DOCUMENT_UPLOAD) && (
                <label>
                  <input type="file" className="sr-only" onChange={handleFileUpload} />
                  <Button size="sm" variant="outline" asChild>
                    <span><Upload className="mr-1.5 h-3.5 w-3.5" />Upload</span>
                  </Button>
                </label>
              )}
            </CardHeader>
            <CardContent>
              {!documents || documents.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No documents uploaded yet.</p>
              ) : (
                <div className="divide-y">
                  {documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="text-sm font-medium">{doc.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{doc.category} · {(doc.sizeBytes / 1024).toFixed(0)} KB</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="ghost" asChild>
                          <a href={doc.downloadUrl} target="_blank" rel="noreferrer">Download</a>
                        </Button>
                        {can(PERMISSIONS.EMPLOYEE_DOCUMENT_UPLOAD) && (
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => deleteMutation.mutate(doc.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {editing && <EmployeeFormDialog employee={employee} onClose={() => setEditing(false)} />}
    </div>
  );
}
