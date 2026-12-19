import { useState, useEffect, useRef, memo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2, Plus, Check, Edit2, X, CalendarIcon, Repeat, GripVertical, ArrowRight, Cloud, CloudOff, Loader2, CheckCircle2, ClipboardPaste, Mic, MicOff, Search } from 'lucide-react';
import { useSpeechInput } from '@/hooks/useSpeechInput';
import { useIsMobile } from '@/hooks/use-mobile';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/hooks/useLanguage';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useCompletionSound } from '@/hooks/useCompletionSound';

import { format, addDays, addWeeks, startOfWeek, Locale } from 'date-fns';
import { ru, enUS } from 'date-fns/locale';
import { cn, withoutUndefined } from '@/lib/utils';
import { todoSchema } from '@/lib/validation';
import { getServerErrorMessage } from '@/lib/errorMessage';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface Todo {
  id: string;
  title: string;
  completed: boolean;
  archived: boolean;
  user_id: string;
  created_at: string;
  updated_at: string;
  due_date: string | null;
  notes: string | null;
  recurrence_type: 'daily' | 'weekdays' | 'weekends' | 'weekly' | 'monthly' | 'yearly' | null;
  order_index: number;
  reminder_time: string | null;
}

interface PendingTodoOperation {
  id: string;
  type: 'insert' | 'update' | 'delete';
  data?: Partial<Todo>;
}

const getPendingTodoOperations = (): PendingTodoOperation[] => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem('offline_pending_operations') || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((operation): operation is PendingTodoOperation => {
      if (!operation || typeof operation !== 'object') return false;
      const candidate = operation as Partial<PendingTodoOperation>;
      return typeof candidate.id === 'string'
        && (candidate.type === 'insert' || candidate.type === 'update' || candidate.type === 'delete');
    });
  } catch {
    return [];
  }
};

const mergePendingChanges = (cloudTodos: Todo[], currentTodos: Todo[]): Todo[] => {
  const merged = new Map(cloudTodos.map(todo => [todo.id, todo]));
  const current = new Map(currentTodos.map(todo => [todo.id, todo]));

  for (const operation of getPendingTodoOperations()) {
    if (operation.type === 'delete') {
      merged.delete(operation.id);
      continue;
    }

    const existing = merged.get(operation.id) ?? current.get(operation.id);
    if (existing) {
      merged.set(operation.id, { ...existing, ...operation.data });
      continue;
    }

    if (operation.type === 'insert' && operation.data?.title) {
      const now = new Date().toISOString();
      merged.set(operation.id, {
        id: operation.id,
        title: operation.data.title,
        completed: operation.data.completed ?? false,
        archived: operation.data.archived ?? false,
        user_id: operation.data.user_id ?? '',
        created_at: operation.data.created_at ?? now,
        updated_at: operation.data.updated_at ?? now,
        due_date: operation.data.due_date ?? null,
        notes: operation.data.notes ?? null,
        recurrence_type: operation.data.recurrence_type ?? null,
        order_index: operation.data.order_index ?? 0,
        reminder_time: operation.data.reminder_time ?? null,
      });
    }
  }

  return Array.from(merged.values());
};

interface SortableItemProps {
  isCompleting?: boolean;
  isNewlyAdded?: boolean;
  todo: Todo;
  editingId: string | null;
  editingText: string;
  editingNotes: string;
  editingDate: Date | undefined;
  editingRecurrence: string;
  dateLocale: Locale;
  t: (key: string) => string;
  setEditingText: (text: string) => void;
  setEditingNotes: (notes: string) => void;
  pasteNotes: () => Promise<void>;

  setEditingDateAndSave: (date: Date | undefined) => void;
  setEditingRecurrenceAndSave: (recurrence: string) => void;
  toggleTodo: (id: string) => void;
  startEditing: (todo: Todo) => void;
  deleteTodo: (id: string) => void;
  saveEditing: () => void;
  cancelEditing: () => void;
  handleEditKeyPress: (e: React.KeyboardEvent) => void;
  renderNotesWithLinks: (notes: string) => React.ReactNode;
  index: number;
  showBadge: boolean;
  onMoveToTop?: (todoId: string) => void;
  moveToTomorrow: (todoId: string) => void;
  setTomorrowAndSave: () => void;
  setNextWeekAndSave: () => void;
}

const SortableItem = memo(({ 
  isCompleting,
  isNewlyAdded,
  todo, 
  editingId,
  editingText,
  editingNotes,
  editingDate,
  editingRecurrence,
  dateLocale,
  t,
  setEditingText,
  setEditingNotes,
  pasteNotes,

  setEditingDateAndSave,
  setEditingRecurrenceAndSave,
  toggleTodo,
  startEditing,
  deleteTodo,
  saveEditing,
  cancelEditing,
  handleEditKeyPress,
  renderNotesWithLinks,
  index,
  showBadge,
  onMoveToTop,
  moveToTomorrow,
  setTomorrowAndSave,
  setNextWeekAndSave,
}: SortableItemProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: todo.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 sm:gap-3 md:gap-2 px-2 sm:px-4 md:px-3 py-1.5 md:py-1 rounded-lg bg-foreground/5 border border-foreground/10 hover:bg-foreground/10 transition-all duration-200 ${
        isCompleting ? 'animate-completing' : ''
      } ${isNewlyAdded ? 'animate-new-task' : ''}`}
    >
      <div className="flex flex-col md:flex-row items-center justify-center gap-2 md:gap-1.5 shrink-0">
        <div
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing touch-none"
        >
          <GripVertical className="w-4 h-4 text-muted-foreground" />
        </div>
        {showBadge && (
          <div 
            className="flex items-center justify-center w-6 h-6 rounded-full bg-red-500 text-white text-xs font-bold shrink-0 cursor-pointer hover:bg-red-600 transition-colors select-none"
            onDoubleClick={() => onMoveToTop?.(todo.id)}
            title={t('double_click_to_top')}
          >
            {index + 1}
          </div>
        )}
        <Button
          onClick={() => toggleTodo(todo.id)}
          aria-label={todo.completed ? t('mark_incomplete') : t('mark_complete')}
          variant="ghost"
          size="icon"
          className={`w-6 h-6 rounded-full border-2 transition-all duration-200 ${
            todo.completed
              ? 'bg-gradient-to-r from-primary to-secondary border-transparent text-white'
              : 'border-muted-foreground/30 hover:border-primary'
          }`}
        >
          {todo.completed && <Check className="w-3 h-3" />}
        </Button>
      </div>
    
    {editingId === todo.id ? (
      <div className="flex-1 flex flex-col gap-2">
        <Input
          value={editingText}
          onChange={(e) => setEditingText(e.target.value)}
          onKeyDown={handleEditKeyPress}
          className="h-8 bg-white/10 border-white/20 text-foreground"
          autoFocus
        />
        <div className="relative">
          <Input
            value={editingNotes}
            onChange={(e) => setEditingNotes(e.target.value)}
            placeholder={t('notes_placeholder')}
            className="h-8 bg-white/10 border-white/20 text-foreground text-xs pr-24"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <Button
              onClick={pasteNotes}
              variant="ghost"
              size="icon"
              className="h-5 w-5 text-muted-foreground hover:text-foreground hover:bg-white/10 p-0 shrink-0"
              title={t('paste')}
            >
              <ClipboardPaste className="w-3 h-3" />
            </Button>
            {editingNotes.length > 0 && (
              <Button
                onClick={() => setEditingNotes('')}
                variant="ghost"
                size="icon"
                className="h-5 w-5 text-muted-foreground hover:text-foreground hover:bg-white/10 p-0 shrink-0"
                title={t('clear')}
              >
                <X className="w-3 h-3" />
              </Button>
            )}
            <span className={`text-xs whitespace-nowrap ${
              editingNotes.length > 200 ? 'text-red-400' : 'text-muted-foreground'
            }`}>
              {editingNotes.length}/200
            </span>
          </div>
        </div>

          <div className="flex flex-col gap-2">
            <div className="flex gap-2 items-center flex-wrap">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "justify-start text-left font-normal bg-white/10 border-white/20 h-8 text-xs",
                      !editingDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="w-3 h-3 mr-1" />
                    {editingDate ? format(editingDate, "EEE dd MMM", { locale: dateLocale }) : t('date')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={editingDate}
                    onSelect={setEditingDateAndSave}
                    className="pointer-events-auto"
                    locale={dateLocale}
                    weekStartsOn={dateLocale === ru ? 1 : 0}
                    autoFocus
                  />
                  <div className="p-2 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingDateAndSave(undefined)}
                      className="w-full h-7 text-xs"
                    >
                      {t('remove_date')}
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
              <Select value={editingRecurrence} onValueChange={setEditingRecurrenceAndSave}>
                <SelectTrigger className="bg-white/10 border-white/20 h-8 text-xs w-auto">
                  <Repeat className="w-3 h-3 mr-1" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('recurrence_none')}</SelectItem>
                  <SelectItem value="daily">{t('recurrence_daily')}</SelectItem>
                  <SelectItem value="weekdays">{t('recurrence_weekdays')}</SelectItem>
                  <SelectItem value="weekends">{t('recurrence_weekends')}</SelectItem>
                  <SelectItem value="weekly">{t('recurrence_weekly')}</SelectItem>
                  <SelectItem value="monthly">{t('recurrence_monthly')}</SelectItem>
                  <SelectItem value="yearly">{t('recurrence_yearly')}</SelectItem>
                </SelectContent>
              </Select>
              <Button
                onClick={setTomorrowAndSave}
                variant="outline"
                className="bg-white/10 border-white/20 text-xs hover:bg-white/20 h-8"
              >
                {t('tomorrow')}
              </Button>
              <Button
                onClick={setNextWeekAndSave}
                variant="outline"
                className="bg-white/10 border-white/20 text-xs hover:bg-white/20 h-8 w-full sm:w-auto"
              >
                {t('next_week')}
              </Button>
            </div>
            <div className="flex gap-2 items-center">
              <Button
                onClick={saveEditing}
                aria-label={t('save')}
                title={t('save')}
                variant="ghost"
                size="icon"
                className="w-8 h-8 text-green-400 hover:text-green-300 hover:bg-green-400/10"
              >
                <Check className="w-4 h-4" />
              </Button>
              <Button
                onClick={cancelEditing}
                aria-label={t('cancel')}
                title={t('cancel')}
                variant="ghost"
                size="icon"
                className="w-7 h-7 sm:w-8 sm:h-8 text-muted-foreground hover:text-foreground hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
      </div>
    ) : (
      <>
      <div className="flex-1 min-w-0 md:grid md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-x-2">
          <span
            title={todo.title}
             className={`block break-words [overflow-wrap:anywhere] text-sm sm:text-base md:text-sm leading-snug transition-all duration-200 ${
              todo.completed
                ? 'line-through text-muted-foreground'
                : 'text-foreground'
            }`}
            onClick={() => !todo.completed && startEditing(todo)}
            style={{ cursor: !todo.completed ? 'pointer' : 'default' }}
          >
            {todo.title}
          </span>
          {todo.notes && (
            <div
              className="mt-1 md:col-span-2 md:row-start-2 md:mt-0.5 text-xs text-muted-foreground min-w-0 max-w-full truncate"
              title={todo.notes}
            >
              {renderNotesWithLinks(todo.notes)}
            </div>
          )}
          <div className="flex items-center gap-2 flex-wrap mt-1 md:mt-0 md:col-start-2 md:row-start-1 md:justify-end">
            {todo.due_date && (
              <div className="flex items-center gap-1">
                <CalendarIcon className="w-3 h-3 text-muted-foreground" />
                <span className={`text-xs ${
                  new Date(todo.due_date) < new Date(new Date().toDateString()) && !todo.completed
                    ? 'text-red-400'
                    : todo.due_date === format(new Date(), 'yyyy-MM-dd')
                      ? 'text-success'
                      : 'text-muted-foreground'
                }`}>
                  {format(new Date(todo.due_date), "EEE dd MMM yyyy", { locale: dateLocale })}
                </span>
              </div>
            )}
            {todo.recurrence_type && (
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20">
                <Repeat className="w-3 h-3 text-primary" />
                <span className="text-xs text-primary">
                  {todo.recurrence_type === 'daily' && t('recurrence_daily')}
                  {todo.recurrence_type === 'weekdays' && t('recurrence_weekdays')}
                  {todo.recurrence_type === 'weekends' && t('recurrence_weekends')}
                  {todo.recurrence_type === 'weekly' && t('recurrence_weekly')}
                  {todo.recurrence_type === 'monthly' && t('recurrence_monthly')}
                  {todo.recurrence_type === 'yearly' && t('recurrence_yearly')}
                 </span>
               </div>
             )}
           </div>
         </div>
         
           <div className="flex flex-col md:flex-row items-center justify-center gap-1 md:gap-0 shrink-0">
            {!todo.completed ? (
              <>
                <Button
                  onClick={() => moveToTomorrow(todo.id)}
                  aria-label={t('move_to_tomorrow')}
                  variant="ghost"
                  size="icon"
                  className="w-7 h-7 sm:w-8 sm:h-8 text-muted-foreground hover:text-primary hover:bg-primary/10"
                  title={t('move_to_tomorrow')}
                >
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <Button
                  onClick={() => startEditing(todo)}
                  aria-label={t('edit_task')}
                  title={t('edit_task')}
                  variant="ghost"
                  size="icon"
                  className="w-7 h-7 sm:w-8 sm:h-8 text-muted-foreground hover:text-foreground hover:bg-white/10"
                >
                  <Edit2 className="w-4 h-4" />
                </Button>
                <Button
                  onClick={() => deleteTodo(todo.id)}
                  aria-label={t('delete_task')}
                  title={t('delete_task')}
                  variant="ghost"
                  size="icon"
                  className="w-7 h-7 sm:w-8 sm:h-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </>
            ) : (
              <Button
                onClick={() => deleteTodo(todo.id)}
                aria-label={t('delete_task')}
                title={t('delete_task')}
                variant="ghost"
                size="icon"
                className="w-7 h-7 sm:w-8 sm:h-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
       </>
     )}
     </div>
  );
});

export default function TodoApp() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTodo, setNewTodo] = useState('');
  const [newTodoDate, setNewTodoDate] = useState<Date | undefined>(new Date());
  const [newTodoRecurrence, setNewTodoRecurrence] = useState<string>('none');
  const [loading, setLoading] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingDate, setEditingDate] = useState<Date | undefined>();
  const [editingNotes, setEditingNotes] = useState('');
  const [editingRecurrence, setEditingRecurrence] = useState<string>('none');
  const [completingIds, setCompletingIds] = useState<Set<string>>(new Set());
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { user } = useAuth();
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const { isOnline, isSyncing, pendingCount, queueOperation } = useOfflineSync();
  const isMobile = useIsMobile();
  const { playCompletionSound } = useCompletionSound();

  const scrollToInputAndFocus = useCallback(() => {
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      inputRef.current?.focus();
    }, 300);
  }, []);

  const dateLocale = language === 'ru' ? ru : enUS;
  const speech = useSpeechInput(
    language === 'ru' ? 'ru-RU' : 'en-US',
    (text) => setNewTodo(text.slice(0, 500)),
    () => toast({
      title: language === 'ru' ? 'Нет доступа к микрофону' : 'Microphone unavailable',
      variant: 'destructive',
    })
  );

  useEffect(() => {
    if (user) {
      fetchTodos();
    }
  }, [user]);

  // Reload from the database after offline changes are synced,
  // whenever the app becomes visible again, and when the network returns.
  useEffect(() => {
    if (!user) return;
    // Cloud rows can be refreshed while changes are queued because fetchTodos
    // reapplies every pending local operation before updating the screen.
    const canReload = () => {
      return navigator.onLine;
    };
    const syncedReload = () => fetchTodos();
    const reload = () => {
      if (canReload()) fetchTodos();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') reload();
    };
    window.addEventListener('offline-sync-complete', syncedReload);
    window.addEventListener('focus', reload);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('offline-sync-complete', syncedReload);
      window.removeEventListener('focus', reload);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Live cloud sync: pick up changes made on other devices instantly
  useEffect(() => {
    if (!user) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    const start = async () => {
      // Realtime needs the current access token to pass RLS checks
      const { data } = await supabase.auth.getSession();
      // The effect can be cleaned up while the session is still loading:
      // never open a channel for a run that has already ended.
      if (cancelled) return;
      if (data.session?.access_token) {
        supabase.realtime.setAuth(data.session.access_token);
      }
      channel = supabase
        .channel(`todos-sync-${user.id}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'todos', filter: `user_id=eq.${user.id}` },
          () => fetchTodos()
        )
        .subscribe();
    };

    start();

    // Fallback polling in case the realtime socket is blocked (mobile networks, PWA)
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        fetchTodos();
      }
    }, 20000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      if (channel) supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);




  // Focus input on mount and after loading
  useEffect(() => {
    if (!loading) {
      inputRef.current?.focus();
    }
  }, [loading]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input/textarea
      const target = e.target as HTMLElement;
      const isInputFocused = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
      
      // Ctrl+N: Focus on new task input (only if not typing)
      if (e.ctrlKey && e.key === 'n' && !isInputFocused) {
        e.preventDefault();
        inputRef.current?.focus();
        return;
      }

      // Ctrl+E: Start editing first incomplete task (only if not typing)
      if (e.ctrlKey && e.key === 'e' && !isInputFocused) {
        e.preventDefault();
        if (editingId) {
          // If already editing, save
          saveEditing();
        } else {
          // Find first incomplete task
          const firstIncompleteTodo = todos.find(t => !t.completed);
          if (firstIncompleteTodo) {
            startEditing(firstIncompleteTodo);
          }
        }
        return;
      }

      // Escape: Cancel editing
      if (e.key === 'Escape' && editingId) {
        e.preventDefault();
        cancelEditing();
        return;
      }

      // Ctrl+S: Save editing
      if (e.ctrlKey && e.key === 's' && editingId) {
        e.preventDefault();
        saveEditing();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingId, todos]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const fetchTodos = async () => {
    try {
      const { data, error } = await supabase
        .from('todos')
        .select('*')
        .eq('archived', false)
        .order('order_index', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTodos(currentTodos => mergePendingChanges((data || []) as Todo[], currentTodos));
    } catch (error: any) {
      toast({
        title: t('error'),
        description: t('failed_load_tasks'),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const addTodo = async (overrideDate?: Date) => {
    if (!newTodo.trim() || !user) return;
    const effectiveDate = overrideDate || newTodoDate || new Date();

    try {
      // Validate input before sending to database
      const validationResult = todoSchema.safeParse({
        title: newTodo.trim(),
        notes: null,
        due_date: format(effectiveDate, 'yyyy-MM-dd'),
        recurrence_type: newTodoRecurrence === 'none' ? null : newTodoRecurrence,
      });

      if (!validationResult.success) {
        const firstError = validationResult.error.errors[0]!;
        toast({
          title: t('error'),
          description: firstError.message,
          variant: 'destructive',
        });
        return;
      }

      const minOrderIndex = todos.length > 0 
        ? Math.min(...todos.map(t => t.order_index || 0))
        : 0;

      const newTodoData = withoutUndefined({
        title: validationResult.data.title,
        user_id: user.id,
        due_date: validationResult.data.due_date,
        recurrence_type: validationResult.data.recurrence_type,
        order_index: minOrderIndex - 1,
      });

      if (isOnline) {
        const { data, error } = await supabase
          .from('todos')
          .insert([newTodoData])
          .select()
          .single();

        if (error) throw error;
        
        setTodos([data as Todo, ...todos]);
        setNewlyAddedId((data as Todo).id);
        setTimeout(() => setNewlyAddedId(null), 600);
      } else {
        // Offline: create temporary todo with local ID
        const tempTodo = {
          ...newTodoData,
          id: `temp-${Date.now()}`,
          completed: false,
          archived: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          notes: null,
        } as Todo;
        
        setTodos([tempTodo, ...todos]);
        setNewlyAddedId(tempTodo.id);
        setTimeout(() => setNewlyAddedId(null), 600);
        queueOperation({
          id: tempTodo.id,
          type: 'insert',
          table: 'todos',
          data: newTodoData,
        });
      }

      setNewTodo('');
      setNewTodoDate(new Date());
      setNewTodoRecurrence('none');
      
      // Focus input after adding task
      setTimeout(() => inputRef.current?.focus(), 0);
      
      toast({
        title: t('success'),
        description: isOnline ? t('task_added') : t('offline_mode'),
        duration: 1000,
      });
    } catch (error: unknown) {
      toast({
        title: t('error'),
        description: getServerErrorMessage(error, t('failed_add_task')),
        variant: "destructive",
      });
    }
  };

  const getNextRecurrenceDate = (currentDate: string, recurrenceType: string): string => {
    const date = new Date(currentDate);
    
    if (recurrenceType === 'daily') {
      date.setDate(date.getDate() + 1);
      return format(date, 'yyyy-MM-dd');
    }
    
    if (recurrenceType === 'weekdays') {
      // Найти следующий рабочий день
      do {
        date.setDate(date.getDate() + 1);
      } while (date.getDay() === 0 || date.getDay() === 6);
      return format(date, 'yyyy-MM-dd');
    }
    
    if (recurrenceType === 'weekends') {
      // Найти следующий выходной день
      do {
        date.setDate(date.getDate() + 1);
      } while (date.getDay() !== 0 && date.getDay() !== 6);
      return format(date, 'yyyy-MM-dd');
    }

    if (recurrenceType === 'weekly') {
      date.setDate(date.getDate() + 7);
      return format(date, 'yyyy-MM-dd');
    }

    if (recurrenceType === 'monthly') {
      date.setMonth(date.getMonth() + 1);
      return format(date, 'yyyy-MM-dd');
    }

    if (recurrenceType === 'yearly') {
      date.setFullYear(date.getFullYear() + 1);
      return format(date, 'yyyy-MM-dd');
    }
    
    return currentDate;
  };

  const toggleTodo = async (id: string) => {
    const todo = todos.find(t => t.id === id);
    if (!todo || !user) return;

    try {
      // Если задача повторяющаяся и её завершают
      if (todo.recurrence_type && !todo.completed) {
        // Start fade-out animation for recurring task
        setCompletingIds(prev => new Set(prev).add(id));
        playCompletionSound();

        // Создаем новую задачу с следующей датой
        const nextDate = getNextRecurrenceDate(todo.due_date || format(new Date(), 'yyyy-MM-dd'), todo.recurrence_type);
        
        const { data: newTodo, error: createError } = await supabase
          .from('todos')
          .insert([{
            title: todo.title,
            user_id: user.id,
            due_date: nextDate,
            recurrence_type: todo.recurrence_type,
            notes: todo.notes,
          }])
          .select()
          .single();

        if (createError) throw createError;

        // Wait for animation, then archive
        setTimeout(async () => {
          try {
            const { error: updateError } = await supabase
              .from('todos')
              .update({ completed: true, archived: true })
              .eq('id', id);

            if (updateError) throw updateError;

            setTodos(prev => [newTodo as Todo, ...prev.filter(t => t.id !== id)]);
            setCompletingIds(prev => {
              const next = new Set(prev);
              next.delete(id);
              return next;
            });
          } catch (err: any) {
            setCompletingIds(prev => {
              const next = new Set(prev);
              next.delete(id);
              return next;
            });
          }
        }, 500);

        toast({
          title: t('success'),
          description: t('recurring_created'),
          duration: 1000,
        });
      } else {
        // Обычное переключение статуса
        const newCompleted = !todo.completed;
        
        if (newCompleted) {
          // Start fade-out animation
          setCompletingIds(prev => new Set(prev).add(id));
          playCompletionSound();

          // Wait for animation, then archive
          setTimeout(async () => {
            try {
              if (isOnline) {
                const { error } = await supabase
                  .from('todos')
                  .update({ completed: true, archived: true })
                  .eq('id', id);

                if (error) throw error;
              } else {
                queueOperation({
                  id,
                  type: 'update',
                  table: 'todos',
                  data: { completed: true, archived: true },
                });
              }

              setTodos(prev => prev.filter(t => t.id !== id));
              setCompletingIds(prev => {
                const next = new Set(prev);
                next.delete(id);
                return next;
              });
            } catch (error: unknown) {
              setCompletingIds(prev => {
                const next = new Set(prev);
                next.delete(id);
                return next;
              });
              toast({
                title: t('error'),
                description: getServerErrorMessage(error, t('failed_update_task')),
                variant: "destructive",
              });
            }
          }, 500);
        } else {
          // Uncompleting (shouldn't happen normally since completed tasks are archived)
          if (isOnline) {
            const { error } = await supabase
              .from('todos')
              .update({ completed: false })
              .eq('id', id);

            if (error) throw error;
          } else {
            queueOperation({
              id,
              type: 'update',
              table: 'todos',
              data: { completed: false },
            });
          }

          setTodos(todos.map(t =>
            t.id === id ? { ...t, completed: false } : t
          ));
        }
      }
    } catch (error: unknown) {
      toast({
        title: t('error'),
        description: getServerErrorMessage(error, t('failed_update_task')),
        variant: "destructive",
      });
    }
  };

  const moveToTomorrow = async (id: string) => {
    try {
      const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');
      if (isOnline) {
        const { error } = await supabase
          .from('todos')
          .update({ due_date: tomorrow })
          .eq('id', id);
        if (error) throw error;
      } else {
        queueOperation({ id, type: 'update', table: 'todos', data: { due_date: tomorrow } });
      }
      setTodos(prev => prev.map(t => t.id === id ? { ...t, due_date: tomorrow } : t));
      toast({ title: t('success'), description: t('task_moved_tomorrow'), duration: 1000 });
    } catch (error: unknown) {
      toast({ title: t('error'), description: getServerErrorMessage(error, t('failed_update_task')), variant: "destructive" });
    }
  };

  const deleteTodo = async (id: string) => {
    try {
      if (isOnline) {
        const { error } = await supabase
          .from('todos')
          .delete()
          .eq('id', id);

        if (error) throw error;
      } else {
        queueOperation({
          id,
          type: 'delete',
          table: 'todos',
        });
      }

      setTodos(todos.filter(todo => todo.id !== id));
      toast({
        title: t('success'),
        description: isOnline ? t('task_deleted') : t('offline_mode'),
        duration: 1000,
      });
    } catch (error: unknown) {
      toast({
        title: t('error'),
        description: getServerErrorMessage(error, t('failed_delete_task')),
        variant: "destructive",
      });
    }
  };

  const startEditing = (todo: Todo) => {
    if (todo.completed) return;
    setEditingId(todo.id);
    setEditingText(todo.title);
    setEditingDate(todo.due_date ? new Date(todo.due_date) : undefined);
    setEditingNotes(todo.notes || '');
    setEditingRecurrence(todo.recurrence_type || 'none');
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingText('');
    setEditingDate(undefined);
    setEditingNotes('');
    setEditingRecurrence('none');
  };

  const pasteNotes = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setEditingNotes(text.slice(0, 200));
    } catch {
      toast({
        title: t('error'),
        description: t('paste_failed'),
        variant: 'destructive',
      });
    }
  };


  const saveEditing = async () => {
    if (!editingText.trim() || !editingId) return;

    try {
      // Validate input before sending to database
      const validationResult = todoSchema.safeParse({
        title: editingText.trim(),
        notes: editingNotes.trim() || null,
        due_date: editingDate ? format(editingDate, 'yyyy-MM-dd') : null,
        recurrence_type: editingRecurrence === 'none' ? null : editingRecurrence,
      });

      if (!validationResult.success) {
        const firstError = validationResult.error.errors[0]!;
        toast({
          title: t('error'),
          description: firstError.message,
          variant: 'destructive',
        });
        return;
      }

      const updateData = withoutUndefined({
        title: validationResult.data.title,
        due_date: validationResult.data.due_date,
        notes: validationResult.data.notes,
        recurrence_type: validationResult.data.recurrence_type,
      });

      if (isOnline) {
        const { error } = await supabase
          .from('todos')
          .update(updateData)
          .eq('id', editingId);

        if (error) throw error;
      } else {
        queueOperation({
          id: editingId,
          type: 'update',
          table: 'todos',
          data: updateData,
        });
      }

      setTodos(todos.map(t =>
        t.id === editingId ? { 
          ...t, 
          title: validationResult.data.title,
          due_date: validationResult.data.due_date ?? null,
          notes: validationResult.data.notes ?? null,
          recurrence_type: validationResult.data.recurrence_type ?? null,
        } : t
      ));
      
      setEditingId(null);
      setEditingText('');
      setEditingDate(undefined);
      setEditingNotes('');
      setEditingRecurrence('none');
      
      toast({
        title: t('success'),
        description: isOnline ? t('task_updated') : t('offline_mode'),
        duration: 1000,
      });
    } catch (error: unknown) {
      toast({
        title: t('error'),
        description: getServerErrorMessage(error, t('failed_update_task')),
        variant: "destructive",
      });
    }
  };

  // Функции для авто-сохранения при изменении даты/повторения
  const saveWithDate = async (newDate: Date | undefined) => {
    if (!editingText.trim() || !editingId) return;

    try {
      const validationResult = todoSchema.safeParse({
        title: editingText.trim(),
        notes: editingNotes.trim() || null,
        due_date: newDate ? format(newDate, 'yyyy-MM-dd') : null,
        recurrence_type: editingRecurrence === 'none' ? null : editingRecurrence,
      });

      if (!validationResult.success) {
        const firstError = validationResult.error.errors[0]!;
        toast({
          title: t('error'),
          description: firstError.message,
          variant: 'destructive',
        });
        return;
      }

      const updateData = withoutUndefined({
        title: validationResult.data.title,
        due_date: validationResult.data.due_date,
        notes: validationResult.data.notes,
        recurrence_type: validationResult.data.recurrence_type,
      });

      if (isOnline) {
        const { error } = await supabase
          .from('todos')
          .update(updateData)
          .eq('id', editingId);

        if (error) throw error;
      } else {
        queueOperation({
          id: editingId,
          type: 'update',
          table: 'todos',
          data: updateData,
        });
      }

      setTodos(todos.map(t =>
        t.id === editingId ? { 
          ...t, 
          title: validationResult.data.title,
          due_date: validationResult.data.due_date ?? null,
          notes: validationResult.data.notes ?? null,
          recurrence_type: validationResult.data.recurrence_type ?? null,
        } : t
      ));
      
      setEditingId(null);
      setEditingText('');
      setEditingDate(undefined);
      setEditingNotes('');
      setEditingRecurrence('none');
      
      toast({
        title: t('success'),
        description: isOnline ? t('task_updated') : t('offline_mode'),
        duration: 1000,
      });
    } catch (error: unknown) {
      toast({
        title: t('error'),
        description: getServerErrorMessage(error, t('failed_update_task')),
        variant: "destructive",
      });
    }
  };

  const saveWithRecurrence = async (newRecurrence: string) => {
    if (!editingText.trim() || !editingId) return;

    try {
      const validationResult = todoSchema.safeParse({
        title: editingText.trim(),
        notes: editingNotes.trim() || null,
        due_date: editingDate ? format(editingDate, 'yyyy-MM-dd') : null,
        recurrence_type: newRecurrence === 'none' ? null : newRecurrence,
      });

      if (!validationResult.success) {
        const firstError = validationResult.error.errors[0]!;
        toast({
          title: t('error'),
          description: firstError.message,
          variant: 'destructive',
        });
        return;
      }

      const updateData = withoutUndefined({
        title: validationResult.data.title,
        due_date: validationResult.data.due_date,
        notes: validationResult.data.notes,
        recurrence_type: validationResult.data.recurrence_type,
      });

      if (isOnline) {
        const { error } = await supabase
          .from('todos')
          .update(updateData)
          .eq('id', editingId);

        if (error) throw error;
      } else {
        queueOperation({
          id: editingId,
          type: 'update',
          table: 'todos',
          data: updateData,
        });
      }

      setTodos(todos.map(t =>
        t.id === editingId ? { 
          ...t, 
          title: validationResult.data.title,
          due_date: validationResult.data.due_date ?? null,
          notes: validationResult.data.notes ?? null,
          recurrence_type: validationResult.data.recurrence_type ?? null,
        } : t
      ));
      
      setEditingId(null);
      setEditingText('');
      setEditingDate(undefined);
      setEditingNotes('');
      setEditingRecurrence('none');
      
      toast({
        title: t('success'),
        description: isOnline ? t('task_updated') : t('offline_mode'),
        duration: 1000,
      });
    } catch (error: unknown) {
      toast({
        title: t('error'),
        description: getServerErrorMessage(error, t('failed_update_task')),
        variant: "destructive",
      });
    }
  };

  const setTomorrowAndSave = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    saveWithDate(tomorrow);
  };

  const setNextWeekAndSave = () => {
    const nextMonday = startOfWeek(addWeeks(new Date(), 1), { weekStartsOn: 1 });
    saveWithDate(nextMonday);
  };

  const archiveCompletedTodos = async () => {
    const completedTodos = todos.filter(todo => todo.completed);
    
    if (completedTodos.length === 0) {
      toast({
        title: t('info'),
        description: t('no_completed_tasks'),
        duration: 1000,
      });
      return;
    }

    try {
      const { error } = await supabase
        .from('todos')
        .update({ archived: true })
        .in('id', completedTodos.map(todo => todo.id));

      if (error) throw error;

      setTodos(todos.filter(todo => !todo.completed));
      toast({
        title: t('success'),
        description: t('tasks_archived').replace('{count}', completedTodos.length.toString()),
        duration: 1000,
      });
    } catch (error: any) {
      toast({
        title: t('error'),
        description: t('failed_archive_tasks'),
        variant: "destructive",
      });
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      addTodo();
    }
  };

  const handleEditKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      saveEditing();
    } else if (e.key === 'Escape') {
      cancelEditing();
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="glass-effect rounded-2xl p-8 shadow-2xl border border-white/20 text-center">
          <div>{t('loading_tasks')}</div>
        </div>
      </div>
    );
  }

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const todayStr = format(today, 'yyyy-MM-dd');
  const tomorrowStr = format(tomorrow, 'yyyy-MM-dd');

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const isSearching = normalizedSearch.length > 0;
  const visibleTodos = isSearching
    ? todos.filter(todo => todo.title.toLowerCase().includes(normalizedSearch))
    : todos;

  const groupedTodos = {
    overdue: visibleTodos.filter(todo => {
      if (!todo.due_date || todo.completed) return false;
      return todo.due_date < todayStr;
    }),
    today: visibleTodos.filter(todo => todo.due_date === todayStr),
    tomorrow: visibleTodos.filter(todo => todo.due_date === tomorrowStr),
    later: visibleTodos.filter(todo => {
      if (!todo.due_date) return true;
      return todo.due_date > tomorrowStr;
    })
  };

  const handleDragEnd = async (event: DragEndEvent, sectionTodos: Todo[]) => {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const oldIndex = sectionTodos.findIndex((todo) => todo.id === active.id);
    const newIndex = sectionTodos.findIndex((todo) => todo.id === over.id);

    const reorderedTodos = arrayMove(sectionTodos, oldIndex, newIndex);
    
    // Update order_index for all items in this section
    const updatedTodos = reorderedTodos.map((todo, index) => ({
      ...todo,
      order_index: index,
    }));

    // Optimistically update UI
    setTodos(prevTodos => {
      const otherTodos = prevTodos.filter(t => !sectionTodos.find(st => st.id === t.id));
      return [...otherTodos, ...updatedTodos];
    });

    // Save to database
    try {
      const updates = updatedTodos.map((todo) =>
        supabase
          .from('todos')
          .update({ order_index: todo.order_index })
          .eq('id', todo.id)
      );

      await Promise.all(updates);
    } catch (error: any) {
      toast({
        title: t('error'),
        description: t('failed_save_order'),
        variant: "destructive",
      });
      // Revert on error
      fetchTodos();
    }
  };

  const moveToTop = async (todoId: string, sectionTodos: Todo[]) => {
    const todoIndex = sectionTodos.findIndex(t => t.id === todoId);
    if (todoIndex <= 0) return; // Already at top or not found

    const reorderedTodos = arrayMove(sectionTodos, todoIndex, 0);
    
    // Update order_index for all items in this section
    const updatedTodos = reorderedTodos.map((todo, index) => ({
      ...todo,
      order_index: index,
    }));

    // Optimistically update UI
    setTodos(prevTodos => {
      const otherTodos = prevTodos.filter(t => !sectionTodos.find(st => st.id === t.id));
      return [...otherTodos, ...updatedTodos];
    });

    // Save to database
    try {
      const updates = updatedTodos.map((todo) =>
        supabase
          .from('todos')
          .update({ order_index: todo.order_index })
          .eq('id', todo.id)
      );

      await Promise.all(updates);
    } catch (error: any) {
      toast({
        title: t('error'),
        description: t('failed_save_order'),
        variant: "destructive",
      });
      // Revert on error
      fetchTodos();
    }
  };

  const renderNotesWithLinks = (notes: string) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = notes.split(urlRegex);
    
    return parts.map((part, index) => {
      if (part.match(urlRegex)) {
        return (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };


  const renderTodoSection = (title: string, sectionTodos: Todo[], emoji: string, showBadge: boolean = false) => {
    if (sectionTodos.length === 0) return null;

    const sortedTodos = sectionTodos.sort((a, b) => {
      if (a.completed === b.completed) {
        return (a.order_index || 0) - (b.order_index || 0);
      }
      return a.completed ? 1 : -1;
    });

    return (
      <div className="mb-6 md:mb-4">
        <div className="flex items-center gap-2 mb-3 md:mb-2">
          <span className="text-lg">{emoji}</span>
          <h2 className="text-lg font-semibold text-foreground">{title}</h2>
          <span className="text-sm text-muted-foreground">({sectionTodos.length})</span>
        </div>
        {isSearching ? (
          <div className="space-y-1.5">
            {sortedTodos.map((todo, index) => renderItem(todo, index, sortedTodos, showBadge))}
          </div>
        ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(event) => handleDragEnd(event, sortedTodos)}
        >
          <SortableContext
            items={sortedTodos.map(t => t.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-1.5">
            {sortedTodos.map((todo, index) => renderItem(todo, index, sortedTodos, showBadge))}
            </div>
          </SortableContext>
        </DndContext>
        )}
      </div>
    );
  };

  const renderItem = (todo: Todo, index: number, sortedTodos: Todo[], showBadge: boolean) => (
    <SortableItem
      key={todo.id}
      isCompleting={completingIds.has(todo.id)}
      isNewlyAdded={newlyAddedId === todo.id}
      todo={todo}
      editingId={editingId}
      editingText={editingText}
      editingNotes={editingNotes}
      editingDate={editingDate}
      editingRecurrence={editingRecurrence}
      dateLocale={dateLocale}
      t={t}
      setEditingText={setEditingText}
      setEditingNotes={setEditingNotes}
      pasteNotes={pasteNotes}
      setEditingDateAndSave={saveWithDate}
      setEditingRecurrenceAndSave={saveWithRecurrence}
      toggleTodo={toggleTodo}
      startEditing={startEditing}
      deleteTodo={deleteTodo}
      saveEditing={saveEditing}
      cancelEditing={cancelEditing}
      handleEditKeyPress={handleEditKeyPress}
      renderNotesWithLinks={renderNotesWithLinks}
      index={index}
      showBadge={showBadge}
      onMoveToTop={(todoId) => moveToTop(todoId, sortedTodos)}
      moveToTomorrow={moveToTomorrow}
      setTomorrowAndSave={setTomorrowAndSave}
      setNextWeekAndSave={setNextWeekAndSave}
    />
  );

  const syncStatus = (
    <div
      className={cn(
        "flex items-center gap-2 text-sm font-medium",
        "max-md:mb-3 max-md:min-h-10 max-md:rounded-lg max-md:border max-md:px-3 max-md:py-2 md:text-xs",
        !isOnline
          ? "text-destructive max-md:border-destructive/30 max-md:bg-destructive/10"
          : pendingCount > 0
            ? "text-primary max-md:border-primary/30 max-md:bg-primary/10"
            : "text-muted-foreground max-md:border-border max-md:bg-muted/60"
      )}
      role="status"
      aria-live="polite"
    >
      {!isOnline ? <CloudOff className="h-4 w-4 shrink-0" />
        : isSyncing ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          : pendingCount > 0 ? <Cloud className="h-4 w-4 shrink-0" />
            : <CheckCircle2 className="h-4 w-4 shrink-0" />}
      <span className="min-w-0">
        {!isOnline
          ? `${t('sync_status_offline')}${pendingCount > 0 ? ` · ${t('sync_status_pending')}: ${pendingCount}` : ''}`
          : isSyncing
            ? `${t('sync_status_syncing')}${pendingCount > 0 ? ` · ${pendingCount}` : ''}`
            : pendingCount > 0
              ? `${t('sync_status_pending')}: ${pendingCount}`
              : t('sync_status_saved')}
      </span>
    </div>
  );
  const syncStatusHost = document.getElementById('desktop-sync-status');

  return (
    <div className="max-w-2xl mx-auto">
      <div className="glass-effect rounded-b-2xl pt-3 pb-6 px-4 sm:px-6 shadow-2xl border border-white/20 border-t-0">

        <div className="md:hidden">{syncStatus}</div>
        {syncStatusHost && createPortal(syncStatus, syncStatusHost)}

        {/* Global search by task title */}
        {todos.length > 0 && (
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('search_tasks')}
              aria-label={t('search_tasks')}
              className="bg-white/10 border-white/20 text-foreground placeholder:text-muted-foreground focus:border-primary pl-9 pr-9"
            />
            {isSearching && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={language === 'ru' ? 'Очистить поиск' : 'Clear search'}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Add Todo Form */}
        <div className="space-y-3">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Input
                ref={inputRef}
                value={newTodo}
                onChange={(e) => setNewTodo(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={speech.listening ? (language === 'ru' ? 'Говорите…' : 'Listening…') : t('add_new_task')}
                className={cn("bg-white/10 border-white/20 text-foreground placeholder:text-muted-foreground focus:border-primary", "pr-10")}
              />
              {(
                <button
                  type="button"
                  onClick={() => {
                    if (!speech.supported) {
                      toast({
                        title: language === 'ru' ? 'Голосовой ввод не поддерживается' : 'Voice input not supported',
                        description: language === 'ru' ? 'Ваш браузер не поддерживает распознавание речи' : 'Your browser does not support speech recognition',
                        variant: 'destructive',
                      });
                      return;
                    }
                    speech.listening ? speech.stop() : speech.start();
                  }}
                  aria-label={language === 'ru' ? 'Голосовой ввод' : 'Voice input'}
                  aria-pressed={speech.listening}
                  className={cn(
                    "absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center transition-colors",
                    speech.listening ? "bg-destructive text-destructive-foreground animate-pulse" : "text-muted-foreground hover:text-foreground hover:bg-white/10"
                  )}
                >
                  {speech.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}
            </div>
            <Button
              onClick={() => addTodo()}
              className="bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 shrink-0"
              size="icon"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex gap-2 justify-start flex-wrap">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "justify-start text-left font-normal bg-white/10 border-white/20 text-xs",
                    !newTodoDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="w-3 h-3 mr-2" />
                  {newTodoDate ? format(newTodoDate, "EEE dd MMM yyyy", { locale: dateLocale }) : t('select_date')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={newTodoDate}
                  onSelect={(date) => {
                    setNewTodoDate(date);
                    if (date && newTodo.trim()) {
                      setTimeout(() => addTodo(date), 0);
                    }
                  }}
                  className="pointer-events-auto"
                  locale={dateLocale}
                  weekStartsOn={dateLocale === ru ? 1 : 0}
                  autoFocus
                />
                <div className="p-2 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setNewTodoDate(undefined)}
                    className="w-full h-7 text-xs"
                  >
                    {t('remove_date')}
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
            <Select value={newTodoRecurrence} onValueChange={setNewTodoRecurrence}>
              <SelectTrigger className="bg-white/10 border-white/20 h-auto text-xs w-auto py-2">
                <Repeat className="w-3 h-3 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t('recurrence_none')}</SelectItem>
                <SelectItem value="daily">{t('recurrence_daily')}</SelectItem>
                <SelectItem value="weekdays">{t('recurrence_weekdays')}</SelectItem>
                <SelectItem value="weekends">{t('recurrence_weekends')}</SelectItem>
                <SelectItem value="weekly">{t('recurrence_weekly')}</SelectItem>
                <SelectItem value="monthly">{t('recurrence_monthly')}</SelectItem>
                <SelectItem value="yearly">{t('recurrence_yearly')}</SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={() => {
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                if (newTodo.trim()) {
                  addTodo(tomorrow);
                } else {
                  setNewTodoDate(tomorrow);
                }
              }}
              variant="outline"
              className="bg-white/10 border-white/20 text-xs hover:bg-white/20"
            >
              {t('tomorrow')}
            </Button>
            <Button
              onClick={() => {
                const nextMonday = startOfWeek(addWeeks(new Date(), 1), { weekStartsOn: 1 });
                if (newTodo.trim()) {
                  addTodo(nextMonday);
                } else {
                  setNewTodoDate(nextMonday);
                }
              }}
              variant="outline"
              className="bg-white/10 border-white/20 text-xs hover:bg-white/20 w-full sm:w-auto"
            >
              {t('next_week')}
            </Button>
          </div>
        </div>

        {/* Archive button removed - tasks auto-archive on completion */}
        {false && (
          <div className="mb-6"></div>
        )}

        {/* Todo Sections */}
        {todos.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <div className="text-4xl mb-4">📝</div>
            <p>{t('no_tasks')}</p>
            <p className="text-sm mt-1">{t('no_tasks_description')}</p>
          </div>
        ) : isSearching && visibleTodos.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <div className="text-4xl mb-4">🔍</div>
            <p>{t('search_no_results')}</p>
          </div>
        ) : (
          <>
            {renderTodoSection(t('overdue'), groupedTodos.overdue, "⚠️", false)}
            {renderTodoSection(t('today'), groupedTodos.today, "📅", true)}
            {renderTodoSection(t('tomorrow'), groupedTodos.tomorrow, "⏰", true)}
            {renderTodoSection(t('later'), groupedTodos.later, "📆", true)}
          </>
        )}

        {/* Stats */}
        {todos.length > 0 && (
          <div className="mt-6 text-center text-sm text-muted-foreground">
            {t('active_tasks')}: {todos.filter(t => !t.completed).length} | {t('total_tasks')}: {todos.length}
          </div>
        )}
      </div>

      {/* Floating Add Button for Mobile */}
      {isMobile && (
        <button
          onClick={scrollToInputAndFocus}
          className="fixed bottom-6 right-6 w-14 h-14 rounded-full bg-gradient-to-r from-primary to-secondary shadow-lg shadow-primary/30 flex items-center justify-center text-white hover:scale-110 active:scale-95 transition-all duration-200 z-50"
          aria-label={t('add_task')}
        >
          <Plus className="w-7 h-7" />
        </button>
      )}
    </div>
  );
}
