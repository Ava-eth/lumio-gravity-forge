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
      setClasses(data || []);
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

    // Subscribe to changes
    const channel = supabase
      .channel('bootcamp-classes-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bootcamp_classes',
        },
        () => {
          fetchClasses();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return { classes, loading, refetch: fetchClasses };
}

export function useUserBootcampProgress(userAddress: string | undefined) {
  const [progress, setProgress] = useState<UserProgress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userAddress) {
      setProgress([]);
      setLoading(false);
      return;
    }

    const fetchProgress = async () => {
      try {
        const { data, error } = await supabase
          .from('user_bootcamp_progress')
          .select('*')
          .eq('user_address', userAddress.toLowerCase());

        if (error) throw error;
        setProgress(data || []);
      } catch (error) {
        console.error('Error fetching progress:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProgress();
  }, [userAddress]);

  return { progress, loading };
}

export function useUserXP(userAddress: string | undefined) {
  const [xpData, setXpData] = useState<UserXP | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userAddress) {
      setXpData(null);
      setLoading(false);
      return;
    }

    const fetchXP = async () => {
      try {
        const { data, error } = await supabase
          .from('user_xp_totals')
          .select('*')
          .eq('user_address', userAddress.toLowerCase())
          .single();

        if (error && error.code !== 'PGRST116') throw error;
        setXpData(data);
      } catch (error) {
        console.error('Error fetching XP:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchXP();

    // Subscribe to XP changes
    const channel = supabase
      .channel(`xp-changes-${userAddress}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_xp_totals',
          filter: `user_address=eq.${userAddress.toLowerCase()}`,
        },
        () => {
          fetchXP();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userAddress]);

  return { xpData, loading };
}

export function useCompleteClass() {
  const { toast } = useToast();

  const completeClass = async (
    userAddress: string,
    classId: string,
    xpReward: number
  ) => {
    try {
      const { data, error } = await supabase
        .from('user_bootcamp_progress')
        .upsert({
          user_address: userAddress.toLowerCase(),
          class_id: classId,
          watch_progress: 100,
          completed: true,
          xp_earned: xpReward,
          completed_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: '🎉 Class Completed!',
        description: `You earned +${xpReward} XP!`,
      });

      return data;
    } catch (error: any) {
      console.error('Error completing class:', error);
      toast({
        title: 'Error',
        description: 'Failed to record class completion',
        variant: 'destructive',
      });
      return null;
    }
  };

  return { completeClass };
}

export function useUpdateProgress() {
  const updateProgress = async (
    userAddress: string,
    classId: string,
    progressPercentage: number
  ) => {
    try {
      await supabase
        .from('user_bootcamp_progress')
        .upsert({
          user_address: userAddress.toLowerCase(),
          class_id: classId,
          watch_progress: progressPercentage,
          started_at: new Date().toISOString(),
        });
    } catch (error) {
      console.error('Error updating progress:', error);
    }
  };

  return { updateProgress };
}

export function useRecordAttendance() {
  const recordAttendance = async (userAddress: string, classId: string) => {
    try {
      await supabase
        .from('bootcamp_attendance')
        .insert({
          user_address: userAddress.toLowerCase(),
          class_id: classId,
        });
    } catch (error) {
      // Ignore unique constraint errors (already recorded)
      console.log('Attendance already recorded or error:', error);
    }
  };

  return { recordAttendance };
}
