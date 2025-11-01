import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from './use-toast';

export interface BootcampClass {
  id: string;
  title: string;
  description: string;
  video_url: string;
  video_duration?: number;
  scheduled_date: string;
  instructor_name?: string;
  category?: string;
  difficulty?: string;
  xp_reward: number;
  thumbnail_url?: string;
  is_published: boolean;
  created_at: string;
}

export interface UserProgress {
  id: string;
  user_address: string;
  class_id: string;
  watch_progress: number;
  completed: boolean;
  xp_earned: number;
  started_at: string;
  completed_at?: string;
}

export interface UserXP {
  user_address: string;
  total_xp: number;
  classes_completed: number;
  current_level: number;
  updated_at: string;
}

export function useBootcampClasses() {
  const [classes, setClasses] = useState<BootcampClass[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchClasses = async () => {
    try {
      const { data, error } = await supabase
        .from('bootcamp_classes')
        .select('*')
        .eq('is_published', true)
        .order('scheduled_date', { ascending: true });

      if (error) throw error;
      setClasses(data as BootcampClass[]);
    } catch (error: any) {
      console.error('Error fetching classes:', error);
      toast({
        title: 'Error',
        description: 'Failed to load bootcamp classes',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClasses();
  }, []);

  return { classes, loading, refetch: fetchClasses };
}

export function useUserProgress(userAddress?: string) {
  const [progress, setProgress] = useState<UserProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchProgress = async () => {
    if (!userAddress) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_bootcamp_progress')
        .select('*')
        .eq('user_address', userAddress.toLowerCase());

      if (error) throw error;
      setProgress(data as UserProgress[]);
    } catch (error: any) {
      console.error('Error fetching progress:', error);
      toast({
        title: 'Error',
        description: 'Failed to load your progress',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProgress();
  }, [userAddress]);

  return { progress, loading, refetch: fetchProgress };
}

export function useUserXP(userAddress?: string) {
  const [xpData, setXpData] = useState<UserXP | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchXP = async () => {
    if (!userAddress) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_xp_totals')
        .select('*')
        .eq('user_address', userAddress.toLowerCase())
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      setXpData(data as UserXP);
    } catch (error: any) {
      console.error('Error fetching XP:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchXP();
  }, [userAddress]);

  return { xpData, loading, refetch: fetchXP };
}

export function useBootcampActions(userAddress?: string) {
  const { toast } = useToast();

  const updateProgress = async (classId: string, watchProgress: number) => {
    if (!userAddress) return;

    try {
      const { error } = await supabase
        .from('user_bootcamp_progress')
        .upsert({
          user_address: userAddress.toLowerCase(),
          class_id: classId,
          watch_progress: watchProgress,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'user_address,class_id'
        });

      if (error) throw error;
    } catch (error: any) {
      console.error('Error updating progress:', error);
      toast({
        title: 'Error',
        description: 'Failed to update progress',
        variant: 'destructive',
      });
    }
  };

  const completeClass = async (classId: string, xpReward: number) => {
    if (!userAddress) return;

    try {
      const { error } = await supabase
        .from('user_bootcamp_progress')
        .upsert({
          user_address: userAddress.toLowerCase(),
          class_id: classId,
          watch_progress: 100,
          completed: true,
          xp_earned: xpReward,
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'user_address,class_id'
        });

      if (error) throw error;

      toast({
        title: '🎉 Class Completed!',
        description: `You earned ${xpReward} XP!`,
      });
    } catch (error: any) {
      console.error('Error completing class:', error);
      toast({
        title: 'Error',
        description: 'Failed to complete class',
        variant: 'destructive',
      });
    }
  };

  const recordAttendance = async (classId: string, durationMinutes?: number) => {
    if (!userAddress) return;

    try {
      const { error } = await supabase
        .from('bootcamp_attendance')
        .insert({
          user_address: userAddress.toLowerCase(),
          class_id: classId,
          duration_minutes: durationMinutes,
        });

      if (error) throw error;

      toast({
        title: '✅ Attendance Recorded',
        description: 'Your attendance has been logged',
      });
    } catch (error: any) {
      console.error('Error recording attendance:', error);
    }
  };

  return { updateProgress, completeClass, recordAttendance };
}
