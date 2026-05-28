export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      about_us_content: {
        Row: {
          content: Json
          created_at: string
          id: string
          is_active: boolean
          section_id: string
          section_label: string
          section_order: number
          updated_at: string
        }
        Insert: {
          content?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          section_id: string
          section_label: string
          section_order?: number
          updated_at?: string
        }
        Update: {
          content?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          section_id?: string
          section_label?: string
          section_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      activities: {
        Row: {
          activity_type: string
          buyer_address: string | null
          collection_address: string | null
          collection_id: string | null
          collection_name: string | null
          created_at: string | null
          currency: string | null
          data_source: string | null
          from_address: string | null
          id: string
          is_read: boolean | null
          marketplace: string | null
          message: string | null
          nft_id: string | null
          nft_image_url: string | null
          nft_name: string | null
          price: number | null
          seller_address: string | null
          title: string | null
          to_address: string | null
          token_id: number | null
          transaction_hash: string | null
          user_id: string | null
        }
        Insert: {
          activity_type: string
          buyer_address?: string | null
          collection_address?: string | null
          collection_id?: string | null
          collection_name?: string | null
          created_at?: string | null
          currency?: string | null
          data_source?: string | null
          from_address?: string | null
          id?: string
          is_read?: boolean | null
          marketplace?: string | null
          message?: string | null
          nft_id?: string | null
          nft_image_url?: string | null
          nft_name?: string | null
          price?: number | null
          seller_address?: string | null
          title?: string | null
          to_address?: string | null
          token_id?: number | null
          transaction_hash?: string | null
          user_id?: string | null
        }
        Update: {
          activity_type?: string
          buyer_address?: string | null
          collection_address?: string | null
          collection_id?: string | null
          collection_name?: string | null
          created_at?: string | null
          currency?: string | null
          data_source?: string | null
          from_address?: string | null
          id?: string
          is_read?: boolean | null
          marketplace?: string | null
          message?: string | null
          nft_id?: string | null
          nft_image_url?: string | null
          nft_name?: string | null
          price?: number | null
          seller_address?: string | null
          title?: string | null
          to_address?: string | null
          token_id?: number | null
          transaction_hash?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tracking_analytics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "activities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_survey_config: {
        Row: {
          cooldown_hours: number
          dwell_seconds: number
          enabled: boolean
          id: number
          lp_amount: number
          session_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          cooldown_hours?: number
          dwell_seconds?: number
          enabled?: boolean
          id?: number
          lp_amount?: number
          session_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          cooldown_hours?: number
          dwell_seconds?: number
          enabled?: boolean
          id?: number
          lp_amount?: number
          session_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      ad_survey_sessions: {
        Row: {
          claimed_at: string | null
          clicked_at: string | null
          created_at: string
          id: string
          ip_hash: string | null
          lp_awarded: number | null
          started_at: string
          user_agent: string | null
          wallet_address: string
        }
        Insert: {
          claimed_at?: string | null
          clicked_at?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          lp_awarded?: number | null
          started_at?: string
          user_agent?: string | null
          wallet_address: string
        }
        Update: {
          claimed_at?: string | null
          clicked_at?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          lp_awarded?: number | null
          started_at?: string
          user_agent?: string | null
          wallet_address?: string
        }
        Relationships: []
      }
      admin_messages: {
        Row: {
          category: string
          created_at: string | null
          from_admin_wallet: string
          id: string
          is_read: boolean
          message: string
          metadata: Json | null
          priority: string
          read_at: string | null
          subject: string
          to_wallet: string
        }
        Insert: {
          category?: string
          created_at?: string | null
          from_admin_wallet: string
          id?: string
          is_read?: boolean
          message: string
          metadata?: Json | null
          priority?: string
          read_at?: string | null
          subject: string
          to_wallet: string
        }
        Update: {
          category?: string
          created_at?: string | null
          from_admin_wallet?: string
          id?: string
          is_read?: boolean
          message?: string
          metadata?: Json | null
          priority?: string
          read_at?: string | null
          subject?: string
          to_wallet?: string
        }
        Relationships: []
      }
      admin_wallets: {
        Row: {
          created_at: string
          id: string
          privileges: Json | null
          wallet_address: string
        }
        Insert: {
          created_at?: string
          id?: string
          privileges?: Json | null
          wallet_address: string
        }
        Update: {
          created_at?: string
          id?: string
          privileges?: Json | null
          wallet_address?: string
        }
        Relationships: []
      }
      ai_sybil_flags: {
        Row: {
          device_fingerprint: string
          flagged_at: string
          flagged_wallet: string
          id: number
          reason: string
          related_wallet: string
          resolved: boolean
        }
        Insert: {
          device_fingerprint: string
          flagged_at?: string
          flagged_wallet: string
          id?: never
          reason?: string
          related_wallet: string
          resolved?: boolean
        }
        Update: {
          device_fingerprint?: string
          flagged_at?: string
          flagged_wallet?: string
          id?: never
          reason?: string
          related_wallet?: string
          resolved?: boolean
        }
        Relationships: []
      }
      ai_user_stats: {
        Row: {
          created_at: string
          device_fingerprint: string | null
          is_blacklisted: boolean
          last_active: string | null
          lumi_balance: number
          referral_count: number
          referral_lumi: number
          total_prompts: number
          wallet_address: string
        }
        Insert: {
          created_at?: string
          device_fingerprint?: string | null
          is_blacklisted?: boolean
          last_active?: string | null
          lumi_balance?: number
          referral_count?: number
          referral_lumi?: number
          total_prompts?: number
          wallet_address: string
        }
        Update: {
          created_at?: string
          device_fingerprint?: string | null
          is_blacklisted?: boolean
          last_active?: string | null
          lumi_balance?: number
          referral_count?: number
          referral_lumi?: number
          total_prompts?: number
          wallet_address?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          created_at: string | null
          key: string
          updated_at: string | null
          value: string
        }
        Insert: {
          created_at?: string | null
          key: string
          updated_at?: string | null
          value: string
        }
        Update: {
          created_at?: string | null
          key?: string
          updated_at?: string | null
          value?: string
        }
        Relationships: []
      }
      badge_lp_claim_cooldowns: {
        Row: {
          created_at: string | null
          id: string
          last_claim_at: string
          next_claim_at: string
          tier_name: string
          updated_at: string | null
          user_address: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          last_claim_at?: string
          next_claim_at: string
          tier_name: string
          updated_at?: string | null
          user_address: string
        }
        Update: {
          created_at?: string | null
          id?: string
          last_claim_at?: string
          next_claim_at?: string
          tier_name?: string
          updated_at?: string | null
          user_address?: string
        }
        Relationships: []
      }
      badge_lp_claim_systems: {
        Row: {
          button_text: string
          created_at: string | null
          enabled: boolean | null
          id: number
          interval_type: string
          interval_value: number
          points_amount: number
          tier_name: string
          updated_at: string | null
        }
        Insert: {
          button_text?: string
          created_at?: string | null
          enabled?: boolean | null
          id?: number
          interval_type: string
          interval_value: number
          points_amount: number
          tier_name: string
          updated_at?: string | null
        }
        Update: {
          button_text?: string
          created_at?: string | null
          enabled?: boolean | null
          id?: number
          interval_type?: string
          interval_value?: number
          points_amount?: number
          tier_name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      badge_tiers: {
        Row: {
          collection_address: string
          created_at: string | null
          id: string
          perk_lp_multiplier: number
          tier_level: number
          tier_name: string
          updated_at: string | null
        }
        Insert: {
          collection_address: string
          created_at?: string | null
          id?: string
          perk_lp_multiplier?: number
          tier_level: number
          tier_name: string
          updated_at?: string | null
        }
        Update: {
          collection_address?: string
          created_at?: string | null
          id?: string
          perk_lp_multiplier?: number
          tier_level?: number
          tier_name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      bootcamp_announcements: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          message: string
          type: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          message: string
          type?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          message?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      bootcamp_assignment_submissions: {
        Row: {
          answers: Json | null
          assignment_id: string
          attempt_number: number
          file_urls: string[] | null
          id: string
          notes: string | null
          passed: boolean
          review_notes: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          score: number | null
          submitted_at: string
          user_address: string
        }
        Insert: {
          answers?: Json | null
          assignment_id: string
          attempt_number?: number
          file_urls?: string[] | null
          id?: string
          notes?: string | null
          passed?: boolean
          review_notes?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          score?: number | null
          submitted_at?: string
          user_address: string
        }
        Update: {
          answers?: Json | null
          assignment_id?: string
          attempt_number?: number
          file_urls?: string[] | null
          id?: string
          notes?: string | null
          passed?: boolean
          review_notes?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          score?: number | null
          submitted_at?: string
          user_address?: string
        }
        Relationships: [
          {
            foreignKeyName: "bootcamp_assignment_submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "bootcamp_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      bootcamp_assignments: {
        Row: {
          assignment_type: string
          class_id: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_compulsory: boolean
          max_attempts: number | null
          passing_score: number | null
          questions: Json | null
          sort_order: number | null
          title: string
          updated_at: string
        }
        Insert: {
          assignment_type?: string
          class_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_compulsory?: boolean
          max_attempts?: number | null
          passing_score?: number | null
          questions?: Json | null
          sort_order?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          assignment_type?: string
          class_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_compulsory?: boolean
          max_attempts?: number | null
          passing_score?: number | null
          questions?: Json | null
          sort_order?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bootcamp_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "bootcamp_classes"
            referencedColumns: ["id"]
          },
        ]
      }
      bootcamp_attendance: {
        Row: {
          attended_at: string
          class_id: string
          duration_minutes: number | null
          id: string
          user_address: string
        }
        Insert: {
          attended_at?: string
          class_id: string
          duration_minutes?: number | null
          id?: string
          user_address: string
        }
        Update: {
          attended_at?: string
          class_id?: string
          duration_minutes?: number | null
          id?: string
          user_address?: string
        }
        Relationships: [
          {
            foreignKeyName: "bootcamp_attendance_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "bootcamp_classes"
            referencedColumns: ["id"]
          },
        ]
      }
      bootcamp_classes: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          difficulty: string | null
          id: string
          instructor_name: string | null
          is_published: boolean
          lp_reward: number
          scheduled_date: string
          thumbnail_url: string | null
          title: string
          updated_at: string
          video_duration: number | null
          video_url: string
          xp_reward: number
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          difficulty?: string | null
          id?: string
          instructor_name?: string | null
          is_published?: boolean
          lp_reward?: number
          scheduled_date: string
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          video_duration?: number | null
          video_url: string
          xp_reward?: number
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          difficulty?: string | null
          id?: string
          instructor_name?: string | null
          is_published?: boolean
          lp_reward?: number
          scheduled_date?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          video_duration?: number | null
          video_url?: string
          xp_reward?: number
        }
        Relationships: []
      }
      bootcamp_page_content: {
        Row: {
          content: Json
          id: string
          is_active: boolean
          section_key: string
          section_label: string
          sort_order: number | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          content?: Json
          id?: string
          is_active?: boolean
          section_key: string
          section_label: string
          sort_order?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: Json
          id?: string
          is_active?: boolean
          section_key?: string
          section_label?: string
          sort_order?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      bootcamp_signups: {
        Row: {
          collection_address: string
          created_at: string | null
          discord_link: string | null
          full_name: string
          id: string
          is_verified: boolean | null
          project_name: string
          updated_at: string | null
          user_id: string | null
          verified_at: string | null
          wallet_address: string
        }
        Insert: {
          collection_address: string
          created_at?: string | null
          discord_link?: string | null
          full_name: string
          id?: string
          is_verified?: boolean | null
          project_name: string
          updated_at?: string | null
          user_id?: string | null
          verified_at?: string | null
          wallet_address: string
        }
        Update: {
          collection_address?: string
          created_at?: string | null
          discord_link?: string | null
          full_name?: string
          id?: string
          is_verified?: boolean | null
          project_name?: string
          updated_at?: string | null
          user_id?: string | null
          verified_at?: string | null
          wallet_address?: string
        }
        Relationships: [
          {
            foreignKeyName: "bootcamp_signups_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "user_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bootcamp_signups_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "user_tracking_analytics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "bootcamp_signups_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      box_reward_weights: {
        Row: {
          box_id: string
          created_at: string
          drop_weight: number
          fixed_chance: number | null
          id: string
          is_enabled: boolean
          reward_id: string
        }
        Insert: {
          box_id: string
          created_at?: string
          drop_weight?: number
          fixed_chance?: number | null
          id?: string
          is_enabled?: boolean
          reward_id: string
        }
        Update: {
          box_id?: string
          created_at?: string
          drop_weight?: number
          fixed_chance?: number | null
          id?: string
          is_enabled?: boolean
          reward_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "box_reward_weights_box_id_fkey"
            columns: ["box_id"]
            isOneToOne: false
            referencedRelation: "mystery_boxes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "box_reward_weights_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "reward_pool"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          created_at: string
          id: string
          message: string
          read: boolean | null
          receiver_wallet: string | null
          sender_wallet: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          read?: boolean | null
          receiver_wallet?: string | null
          sender_wallet: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          read?: boolean | null
          receiver_wallet?: string | null
          sender_wallet?: string
          updated_at?: string
        }
        Relationships: []
      }
      collection_follows: {
        Row: {
          collection_address: string
          created_at: string
          id: string
          user_wallet: string
        }
        Insert: {
          collection_address: string
          created_at?: string
          id?: string
          user_wallet: string
        }
        Update: {
          collection_address?: string
          created_at?: string
          id?: string
          user_wallet?: string
        }
        Relationships: []
      }
      collection_offers: {
        Row: {
          block_number: number | null
          collection_address: string
          created_at: string | null
          expires_at: string
          id: string
          is_active: boolean | null
          marketplace: string
          offer_id: number
          offer_price: number
          offeror_address: string
          quantity: number
          remaining_quantity: number | null
          transaction_hash: string | null
          updated_at: string | null
        }
        Insert: {
          block_number?: number | null
          collection_address: string
          created_at?: string | null
          expires_at: string
          id?: string
          is_active?: boolean | null
          marketplace?: string
          offer_id: number
          offer_price: number
          offeror_address: string
          quantity?: number
          remaining_quantity?: number | null
          transaction_hash?: string | null
          updated_at?: string | null
        }
        Update: {
          block_number?: number | null
          collection_address?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          is_active?: boolean | null
          marketplace?: string
          offer_id?: number
          offer_price?: number
          offeror_address?: string
          quantity?: number
          remaining_quantity?: number | null
          transaction_hash?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      collection_phases: {
        Row: {
          contract_address: string
          created_at: string
          end_time: string | null
          id: string
          is_active: boolean
          max_per_wallet: number
          max_supply: number
          phase_id: number
          phase_name: string
          price: number
          requires_allowlist: boolean
          start_time: string | null
          total_minted: number
          updated_at: string
        }
        Insert: {
          contract_address: string
          created_at?: string
          end_time?: string | null
          id?: string
          is_active?: boolean
          max_per_wallet?: number
          max_supply?: number
          phase_id: number
          phase_name: string
          price?: number
          requires_allowlist?: boolean
          start_time?: string | null
          total_minted?: number
          updated_at?: string
        }
        Update: {
          contract_address?: string
          created_at?: string
          end_time?: string | null
          id?: string
          is_active?: boolean
          max_per_wallet?: number
          max_supply?: number
          phase_id?: number
          phase_name?: string
          price?: number
          requires_allowlist?: boolean
          start_time?: string | null
          total_minted?: number
          updated_at?: string
        }
        Relationships: []
      }
      collection_verification_requests: {
        Row: {
          admin_notes: string | null
          contract_address: string
          contract_name: string
          contract_symbol: string | null
          created_at: string | null
          id: string
          mint_price: number
          owner_wallet: string
          requested_at: string | null
          reviewed_at: string | null
          reviewed_by_wallet: string | null
          status: string
          total_supply: number
          updated_at: string | null
        }
        Insert: {
          admin_notes?: string | null
          contract_address: string
          contract_name: string
          contract_symbol?: string | null
          created_at?: string | null
          id?: string
          mint_price?: number
          owner_wallet: string
          requested_at?: string | null
          reviewed_at?: string | null
          reviewed_by_wallet?: string | null
          status?: string
          total_supply?: number
          updated_at?: string | null
        }
        Update: {
          admin_notes?: string | null
          contract_address?: string
          contract_name?: string
          contract_symbol?: string | null
          created_at?: string | null
          id?: string
          mint_price?: number
          owner_wallet?: string
          requested_at?: string | null
          reviewed_at?: string | null
          reviewed_by_wallet?: string | null
          status?: string
          total_supply?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      collection_wallet_mints: {
        Row: {
          collection_address: string
          created_at: string | null
          id: string
          last_mint_at: string | null
          mint_count: number | null
          updated_at: string | null
          wallet_address: string
        }
        Insert: {
          collection_address: string
          created_at?: string | null
          id?: string
          last_mint_at?: string | null
          mint_count?: number | null
          updated_at?: string | null
          wallet_address: string
        }
        Update: {
          collection_address?: string
          created_at?: string | null
          id?: string
          last_mint_at?: string | null
          mint_count?: number | null
          updated_at?: string | null
          wallet_address?: string
        }
        Relationships: []
      }
      commission_withdrawals: {
        Row: {
          admin_notes: string | null
          amount: number
          id: string
          nft_details: Json | null
          processed_at: string | null
          processed_by_wallet: string | null
          requested_at: string | null
          status: string | null
          transaction_hash: string | null
          user_wallet: string
        }
        Insert: {
          admin_notes?: string | null
          amount: number
          id?: string
          nft_details?: Json | null
          processed_at?: string | null
          processed_by_wallet?: string | null
          requested_at?: string | null
          status?: string | null
          transaction_hash?: string | null
          user_wallet: string
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          id?: string
          nft_details?: Json | null
          processed_at?: string | null
          processed_by_wallet?: string | null
          requested_at?: string | null
          status?: string | null
          transaction_hash?: string | null
          user_wallet?: string
        }
        Relationships: []
      }
      contract_whitelist: {
        Row: {
          added_by_wallet: string
          contract_address: string
          created_at: string
          id: string
          wallet_address: string
        }
        Insert: {
          added_by_wallet: string
          contract_address: string
          created_at?: string
          id?: string
          wallet_address: string
        }
        Update: {
          added_by_wallet?: string
          contract_address?: string
          created_at?: string
          id?: string
          wallet_address?: string
        }
        Relationships: []
      }
      external_collection_settings: {
        Row: {
          banner_image: string | null
          collection_name: string
          collection_page_priority: number | null
          collection_symbol: string | null
          contract_address: string
          created_at: string | null
          deployer_address: string | null
          hero_priority: number | null
          homepage_priority: number | null
          hot_priority: number | null
          id: string
          is_featured: boolean | null
          is_official: boolean | null
          new_priority: number | null
          profile_image: string | null
          stats_priority: number | null
          updated_at: string | null
        }
        Insert: {
          banner_image?: string | null
          collection_name: string
          collection_page_priority?: number | null
          collection_symbol?: string | null
          contract_address: string
          created_at?: string | null
          deployer_address?: string | null
          hero_priority?: number | null
          homepage_priority?: number | null
          hot_priority?: number | null
          id?: string
          is_featured?: boolean | null
          is_official?: boolean | null
          new_priority?: number | null
          profile_image?: string | null
          stats_priority?: number | null
          updated_at?: string | null
        }
        Update: {
          banner_image?: string | null
          collection_name?: string
          collection_page_priority?: number | null
          collection_symbol?: string | null
          contract_address?: string
          created_at?: string | null
          deployer_address?: string | null
          hero_priority?: number | null
          homepage_priority?: number | null
          hot_priority?: number | null
          id?: string
          is_featured?: boolean | null
          is_official?: boolean | null
          new_priority?: number | null
          profile_image?: string | null
          stats_priority?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      external_contracts: {
        Row: {
          added_by_admin: boolean | null
          contract_address: string
          contract_name: string
          contract_type: string
          created_at: string | null
          description: string | null
          id: string
          is_verified: boolean | null
          network: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          added_by_admin?: boolean | null
          contract_address: string
          contract_name: string
          contract_type: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_verified?: boolean | null
          network?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          added_by_admin?: boolean | null
          contract_address?: string
          contract_name?: string
          contract_type?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_verified?: boolean | null
          network?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "external_contracts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_contracts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tracking_analytics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "external_contracts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      external_marketplace_items: {
        Row: {
          block_number: number | null
          buyer_address: string | null
          chain_id: number
          collection_address: string
          collection_is_verified: boolean | null
          created_at: string | null
          id: string
          is_active: boolean | null
          list_id: number | null
          listing_status: string | null
          listing_type: string | null
          marketplace_name: string | null
          price: number | null
          seller_address: string
          token_id: string
          transaction_hash: string | null
          updated_at: string | null
        }
        Insert: {
          block_number?: number | null
          buyer_address?: string | null
          chain_id?: number
          collection_address: string
          collection_is_verified?: boolean | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          list_id?: number | null
          listing_status?: string | null
          listing_type?: string | null
          marketplace_name?: string | null
          price?: number | null
          seller_address: string
          token_id: string
          transaction_hash?: string | null
          updated_at?: string | null
        }
        Update: {
          block_number?: number | null
          buyer_address?: string | null
          chain_id?: number
          collection_address?: string
          collection_is_verified?: boolean | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          list_id?: number | null
          listing_status?: string | null
          listing_type?: string | null
          marketplace_name?: string | null
          price?: number | null
          seller_address?: string
          token_id?: string
          transaction_hash?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      game_api_keys: {
        Row: {
          allowed_origins: string[] | null
          created_at: string
          created_by: string | null
          game_id: string
          id: string
          is_active: boolean
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          rate_limit_per_minute: number
        }
        Insert: {
          allowed_origins?: string[] | null
          created_at?: string
          created_by?: string | null
          game_id: string
          id?: string
          is_active?: boolean
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          rate_limit_per_minute?: number
        }
        Update: {
          allowed_origins?: string[] | null
          created_at?: string
          created_by?: string | null
          game_id?: string
          id?: string
          is_active?: boolean
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          rate_limit_per_minute?: number
        }
        Relationships: []
      }
      game_sessions: {
        Row: {
          api_key_id: string | null
          created_at: string
          game_id: string
          id: string
          idempotency_key: string
          metadata: Json | null
          multiplier: number | null
          opened_at: string
          payout_lp: number
          session_type: string
          settled_at: string | null
          status: string
          user_wallet: string
          wager_lp: number
        }
        Insert: {
          api_key_id?: string | null
          created_at?: string
          game_id: string
          id?: string
          idempotency_key: string
          metadata?: Json | null
          multiplier?: number | null
          opened_at?: string
          payout_lp?: number
          session_type: string
          settled_at?: string | null
          status?: string
          user_wallet: string
          wager_lp?: number
        }
        Update: {
          api_key_id?: string | null
          created_at?: string
          game_id?: string
          id?: string
          idempotency_key?: string
          metadata?: Json | null
          multiplier?: number | null
          opened_at?: string
          payout_lp?: number
          session_type?: string
          settled_at?: string | null
          status?: string
          user_wallet?: string
          wager_lp?: number
        }
        Relationships: []
      }
      hero_slides: {
        Row: {
          banner_url: string
          collection_address: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          end_date: string | null
          id: string
          image_url: string | null
          is_active: boolean
          link_text: string | null
          link_url: string | null
          priority: number
          slide_type: string
          start_date: string | null
          stat1_label: string | null
          stat1_value: string | null
          stat2_label: string | null
          stat2_value: string | null
          subtitle: string | null
          title: string | null
          updated_at: string | null
        }
        Insert: {
          banner_url: string
          collection_address?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          link_text?: string | null
          link_url?: string | null
          priority?: number
          slide_type: string
          start_date?: string | null
          stat1_label?: string | null
          stat1_value?: string | null
          stat2_label?: string | null
          stat2_value?: string | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          banner_url?: string
          collection_address?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          link_text?: string | null
          link_url?: string | null
          priority?: number
          slide_type?: string
          start_date?: string | null
          stat1_label?: string | null
          stat1_value?: string | null
          stat2_label?: string | null
          stat2_value?: string | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      indexer_state: {
        Row: {
          created_at: string | null
          id: number
          indexer_name: string
          last_processed_block: number
          last_updated: string | null
        }
        Insert: {
          created_at?: string | null
          id?: number
          indexer_name: string
          last_processed_block: number
          last_updated?: string | null
        }
        Update: {
          created_at?: string | null
          id?: number
          indexer_name?: string
          last_processed_block?: number
          last_updated?: string | null
        }
        Relationships: []
      }
      launchpad_contributions: {
        Row: {
          amount: number
          contributor_wallet: string
          created_at: string
          id: string
          network: string | null
          project_id: string
          refunded: boolean | null
          tokens_allocated: number
          tokens_claimed: number
          tx_hash: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          contributor_wallet: string
          created_at?: string
          id?: string
          network?: string | null
          project_id: string
          refunded?: boolean | null
          tokens_allocated?: number
          tokens_claimed?: number
          tx_hash?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          contributor_wallet?: string
          created_at?: string
          id?: string
          network?: string | null
          project_id?: string
          refunded?: boolean | null
          tokens_allocated?: number
          tokens_claimed?: number
          tx_hash?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "launchpad_contributions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "launchpad_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      launchpad_projects: {
        Row: {
          chain_project_id: number | null
          created_at: string
          creator_avatar_url: string | null
          creator_name: string | null
          creator_wallet: string
          discord_url: string | null
          end_time: string | null
          escrow_address: string | null
          factory_address: string | null
          hard_cap: number
          id: string
          is_featured: boolean | null
          is_hidden: boolean | null
          is_verified: boolean | null
          liquidity_percent: number | null
          listing_price: number | null
          max_contribution: number | null
          medium_url: string | null
          min_contribution: number
          mode: string
          participants_count: number
          raised_amount: number
          reputation_score: number | null
          soft_cap: number
          start_time: string | null
          status: string
          telegram_url: string | null
          tge_unlock_percent: number | null
          token_address: string | null
          token_banner_url: string | null
          token_description: string | null
          token_logo_url: string | null
          token_name: string
          token_price: number
          token_symbol: string
          tokens_for_sale: number
          total_supply: number
          twitter_url: string | null
          updated_at: string
          vesting_cliff_days: number | null
          vesting_duration_days: number | null
          vesting_enabled: boolean | null
          website_url: string | null
          whitelist_addresses: string[] | null
          whitelist_enabled: boolean | null
        }
        Insert: {
          chain_project_id?: number | null
          created_at?: string
          creator_avatar_url?: string | null
          creator_name?: string | null
          creator_wallet: string
          discord_url?: string | null
          end_time?: string | null
          escrow_address?: string | null
          factory_address?: string | null
          hard_cap?: number
          id?: string
          is_featured?: boolean | null
          is_hidden?: boolean | null
          is_verified?: boolean | null
          liquidity_percent?: number | null
          listing_price?: number | null
          max_contribution?: number | null
          medium_url?: string | null
          min_contribution?: number
          mode?: string
          participants_count?: number
          raised_amount?: number
          reputation_score?: number | null
          soft_cap?: number
          start_time?: string | null
          status?: string
          telegram_url?: string | null
          tge_unlock_percent?: number | null
          token_address?: string | null
          token_banner_url?: string | null
          token_description?: string | null
          token_logo_url?: string | null
          token_name: string
          token_price: number
          token_symbol: string
          tokens_for_sale: number
          total_supply: number
          twitter_url?: string | null
          updated_at?: string
          vesting_cliff_days?: number | null
          vesting_duration_days?: number | null
          vesting_enabled?: boolean | null
          website_url?: string | null
          whitelist_addresses?: string[] | null
          whitelist_enabled?: boolean | null
        }
        Update: {
          chain_project_id?: number | null
          created_at?: string
          creator_avatar_url?: string | null
          creator_name?: string | null
          creator_wallet?: string
          discord_url?: string | null
          end_time?: string | null
          escrow_address?: string | null
          factory_address?: string | null
          hard_cap?: number
          id?: string
          is_featured?: boolean | null
          is_hidden?: boolean | null
          is_verified?: boolean | null
          liquidity_percent?: number | null
          listing_price?: number | null
          max_contribution?: number | null
          medium_url?: string | null
          min_contribution?: number
          mode?: string
          participants_count?: number
          raised_amount?: number
          reputation_score?: number | null
          soft_cap?: number
          start_time?: string | null
          status?: string
          telegram_url?: string | null
          tge_unlock_percent?: number | null
          token_address?: string | null
          token_banner_url?: string | null
          token_description?: string | null
          token_logo_url?: string | null
          token_name?: string
          token_price?: number
          token_symbol?: string
          tokens_for_sale?: number
          total_supply?: number
          twitter_url?: string | null
          updated_at?: string
          vesting_cliff_days?: number | null
          vesting_duration_days?: number | null
          vesting_enabled?: boolean | null
          website_url?: string | null
          whitelist_addresses?: string[] | null
          whitelist_enabled?: boolean | null
        }
        Relationships: []
      }
      live_mint_spotlight: {
        Row: {
          banner_image: string
          button_text: string | null
          collection_address: string
          collection_name: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          mint_end_date: string | null
          mint_start_date: string | null
          priority: number
          subtitle: string | null
          title: string
          updated_at: string
        }
        Insert: {
          banner_image: string
          button_text?: string | null
          collection_address: string
          collection_name: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          mint_end_date?: string | null
          mint_start_date?: string | null
          priority?: number
          subtitle?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          banner_image?: string
          button_text?: string | null
          collection_address?: string
          collection_name?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          mint_end_date?: string | null
          mint_start_date?: string | null
          priority?: number
          subtitle?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      lp_balances: {
        Row: {
          balance: number
          created_at: string | null
          id: string
          last_synced_at: string | null
          total_earned: number
          total_spent: number
          updated_at: string | null
          user_wallet: string
        }
        Insert: {
          balance?: number
          created_at?: string | null
          id?: string
          last_synced_at?: string | null
          total_earned?: number
          total_spent?: number
          updated_at?: string | null
          user_wallet: string
        }
        Update: {
          balance?: number
          created_at?: string | null
          id?: string
          last_synced_at?: string | null
          total_earned?: number
          total_spent?: number
          updated_at?: string | null
          user_wallet?: string
        }
        Relationships: []
      }
      lp_migration_challenges: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          message: string
          nonce: string
          used: boolean
          wallet_address: string
        }
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          message: string
          nonce: string
          used?: boolean
          wallet_address: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          message?: string
          nonce?: string
          used?: boolean
          wallet_address?: string
        }
        Relationships: []
      }
      lp_migration_claims: {
        Row: {
          chain: string
          chain_id: number | null
          claimed_at: string
          confirmed_at: string | null
          contract_address: string | null
          created_at: string
          expires_at: string | null
          id: string
          lp_amount_wei: string | null
          lp_spent: number
          nonce: number
          signature: string | null
          status: string
          tokens_received: number
          tx_hash: string | null
          wallet_address: string
        }
        Insert: {
          chain: string
          chain_id?: number | null
          claimed_at?: string
          confirmed_at?: string | null
          contract_address?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          lp_amount_wei?: string | null
          lp_spent?: number
          nonce: number
          signature?: string | null
          status?: string
          tokens_received?: number
          tx_hash?: string | null
          wallet_address: string
        }
        Update: {
          chain?: string
          chain_id?: number | null
          claimed_at?: string
          confirmed_at?: string | null
          contract_address?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          lp_amount_wei?: string | null
          lp_spent?: number
          nonce?: number
          signature?: string | null
          status?: string
          tokens_received?: number
          tx_hash?: string | null
          wallet_address?: string
        }
        Relationships: []
      }
      lp_migration_config: {
        Row: {
          created_at: string
          exchange_rate: number
          gravity_contract_address: string | null
          holder_gate_min_balance: number | null
          holder_gate_token_address: string | null
          holder_gate_token_decimals: number | null
          holder_gate_token_symbol: string | null
          id: string
          is_enabled: boolean
          max_claim_per_wallet: number | null
          migration_fee_lp: number
          monad_contract_address: string | null
          oracle_signer_address: string | null
          presale_project_id: string | null
          token_address_gravity: string | null
          token_address_monad: string | null
          token_decimals: number | null
          token_symbol: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          exchange_rate?: number
          gravity_contract_address?: string | null
          holder_gate_min_balance?: number | null
          holder_gate_token_address?: string | null
          holder_gate_token_decimals?: number | null
          holder_gate_token_symbol?: string | null
          id?: string
          is_enabled?: boolean
          max_claim_per_wallet?: number | null
          migration_fee_lp?: number
          monad_contract_address?: string | null
          oracle_signer_address?: string | null
          presale_project_id?: string | null
          token_address_gravity?: string | null
          token_address_monad?: string | null
          token_decimals?: number | null
          token_symbol?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          exchange_rate?: number
          gravity_contract_address?: string | null
          holder_gate_min_balance?: number | null
          holder_gate_token_address?: string | null
          holder_gate_token_decimals?: number | null
          holder_gate_token_symbol?: string | null
          id?: string
          is_enabled?: boolean
          max_claim_per_wallet?: number | null
          migration_fee_lp?: number
          monad_contract_address?: string | null
          oracle_signer_address?: string | null
          presale_project_id?: string | null
          token_address_gravity?: string | null
          token_address_monad?: string | null
          token_decimals?: number | null
          token_symbol?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lp_migration_config_presale_project_id_fkey"
            columns: ["presale_project_id"]
            isOneToOne: false
            referencedRelation: "launchpad_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      lp_raffle_tickets: {
        Row: {
          created_at: string
          id: string
          lp_spent: number
          purchased_at: string
          raffle_id: string
          tickets_bought: number
          transaction_id: string | null
          user_wallet: string
        }
        Insert: {
          created_at?: string
          id?: string
          lp_spent: number
          purchased_at?: string
          raffle_id: string
          tickets_bought?: number
          transaction_id?: string | null
          user_wallet: string
        }
        Update: {
          created_at?: string
          id?: string
          lp_spent?: number
          purchased_at?: string
          raffle_id?: string
          tickets_bought?: number
          transaction_id?: string | null
          user_wallet?: string
        }
        Relationships: [
          {
            foreignKeyName: "lp_raffle_tickets_raffle_id_fkey"
            columns: ["raffle_id"]
            isOneToOne: false
            referencedRelation: "raffles"
            referencedColumns: ["id"]
          },
        ]
      }
      lp_transactions: {
        Row: {
          collection_address: string
          created_at: string | null
          external_reference_id: string | null
          id: string
          lp_amount: number
          status: string
          token_id: string | null
          transaction_type: string
          tx_hash: string | null
          updated_at: string | null
          user_wallet: string
        }
        Insert: {
          collection_address: string
          created_at?: string | null
          external_reference_id?: string | null
          id?: string
          lp_amount: number
          status?: string
          token_id?: string | null
          transaction_type: string
          tx_hash?: string | null
          updated_at?: string | null
          user_wallet: string
        }
        Update: {
          collection_address?: string
          created_at?: string | null
          external_reference_id?: string | null
          id?: string
          lp_amount?: number
          status?: string
          token_id?: string | null
          transaction_type?: string
          tx_hash?: string | null
          updated_at?: string | null
          user_wallet?: string
        }
        Relationships: []
      }
      lumio_doll_config: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean
          layer_color: string | null
          layer_level: number
          layer_name: string | null
          lp_cost: number
          reward_lp: number
          success_rate: number
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean
          layer_color?: string | null
          layer_level: number
          layer_name?: string | null
          lp_cost: number
          reward_lp: number
          success_rate: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean
          layer_color?: string | null
          layer_level?: number
          layer_name?: string | null
          lp_cost?: number
          reward_lp?: number
          success_rate?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      lumio_doll_games: {
        Row: {
          cashed_out: boolean
          ended_at: string | null
          final_layer: number
          game_state: string
          id: string
          started_at: string | null
          total_spent: number
          total_won: number
          wallet_address: string
        }
        Insert: {
          cashed_out?: boolean
          ended_at?: string | null
          final_layer?: number
          game_state?: string
          id?: string
          started_at?: string | null
          total_spent?: number
          total_won?: number
          wallet_address: string
        }
        Update: {
          cashed_out?: boolean
          ended_at?: string | null
          final_layer?: number
          game_state?: string
          id?: string
          started_at?: string | null
          total_spent?: number
          total_won?: number
          wallet_address?: string
        }
        Relationships: []
      }
      marketplace_bids: {
        Row: {
          bid_amount: number
          bidder_wallet_address: string
          created_at: string
          currency: string
          id: string
          is_winning_bid: boolean | null
          marketplace_item_id: string
          transaction_hash: string | null
        }
        Insert: {
          bid_amount: number
          bidder_wallet_address: string
          created_at?: string
          currency?: string
          id?: string
          is_winning_bid?: boolean | null
          marketplace_item_id: string
          transaction_hash?: string | null
        }
        Update: {
          bid_amount?: number
          bidder_wallet_address?: string
          created_at?: string
          currency?: string
          id?: string
          is_winning_bid?: boolean | null
          marketplace_item_id?: string
          transaction_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_bids_item_id_fkey"
            columns: ["marketplace_item_id"]
            isOneToOne: false
            referencedRelation: "marketplace_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_bids_item_id_fkey"
            columns: ["marketplace_item_id"]
            isOneToOne: false
            referencedRelation: "nft_enriched_view"
            referencedColumns: ["lumio_marketplace_id"]
          },
        ]
      }
      marketplace_collections: {
        Row: {
          avg_price: number | null
          banner_image: string | null
          category: string | null
          chain_id: number
          collection_address: string
          collection_image: string | null
          collection_name: string
          collection_page_priority: number | null
          collection_symbol: string | null
          collection_type: string
          created_at: string | null
          deployer_address: string | null
          first_seen_at: string | null
          floor_price: number | null
          highest_sale: number | null
          id: string
          is_active: boolean | null
          is_external: boolean | null
          is_featured: boolean | null
          is_hidden: boolean | null
          is_verified: boolean | null
          last_synced_at: string | null
          listed_count: number | null
          sales_1h: number | null
          sales_24h: number | null
          sales_7d: number | null
          stats_updated_at: string | null
          total_holders: number | null
          total_sales: number | null
          total_supply: number | null
          total_volume: number | null
          unique_holders: number | null
          updated_at: string | null
          volume_1h: number | null
          volume_24h: number | null
          volume_7d: number | null
          volume_change_24h: number | null
          volume_change_7d: number | null
        }
        Insert: {
          avg_price?: number | null
          banner_image?: string | null
          category?: string | null
          chain_id?: number
          collection_address: string
          collection_image?: string | null
          collection_name: string
          collection_page_priority?: number | null
          collection_symbol?: string | null
          collection_type: string
          created_at?: string | null
          deployer_address?: string | null
          first_seen_at?: string | null
          floor_price?: number | null
          highest_sale?: number | null
          id?: string
          is_active?: boolean | null
          is_external?: boolean | null
          is_featured?: boolean | null
          is_hidden?: boolean | null
          is_verified?: boolean | null
          last_synced_at?: string | null
          listed_count?: number | null
          sales_1h?: number | null
          sales_24h?: number | null
          sales_7d?: number | null
          stats_updated_at?: string | null
          total_holders?: number | null
          total_sales?: number | null
          total_supply?: number | null
          total_volume?: number | null
          unique_holders?: number | null
          updated_at?: string | null
          volume_1h?: number | null
          volume_24h?: number | null
          volume_7d?: number | null
          volume_change_24h?: number | null
          volume_change_7d?: number | null
        }
        Update: {
          avg_price?: number | null
          banner_image?: string | null
          category?: string | null
          chain_id?: number
          collection_address?: string
          collection_image?: string | null
          collection_name?: string
          collection_page_priority?: number | null
          collection_symbol?: string | null
          collection_type?: string
          created_at?: string | null
          deployer_address?: string | null
          first_seen_at?: string | null
          floor_price?: number | null
          highest_sale?: number | null
          id?: string
          is_active?: boolean | null
          is_external?: boolean | null
          is_featured?: boolean | null
          is_hidden?: boolean | null
          is_verified?: boolean | null
          last_synced_at?: string | null
          listed_count?: number | null
          sales_1h?: number | null
          sales_24h?: number | null
          sales_7d?: number | null
          stats_updated_at?: string | null
          total_holders?: number | null
          total_sales?: number | null
          total_supply?: number | null
          total_volume?: number | null
          unique_holders?: number | null
          updated_at?: string | null
          volume_1h?: number | null
          volume_24h?: number | null
          volume_7d?: number | null
          volume_change_24h?: number | null
          volume_change_7d?: number | null
        }
        Relationships: []
      }
      marketplace_items: {
        Row: {
          auction_end_time: string | null
          auction_id: number | null
          auction_start_time: string | null
          buyer_id: string | null
          chain_id: number
          contract_address: string | null
          created_at: string
          currency: string
          expires_at: string | null
          highest_bid: number | null
          highest_bidder_wallet: string | null
          id: string
          is_active: boolean
          listing_type: string
          marketplace_contract: string | null
          nft_id: string | null
          platform_fee: number | null
          price: number
          reserve_price: number | null
          seller_id: string | null
          seller_wallet_address: string
          sold_at: string | null
          start_price: number | null
          token_id: number | null
          transaction_hash: string | null
          updated_at: string
        }
        Insert: {
          auction_end_time?: string | null
          auction_id?: number | null
          auction_start_time?: string | null
          buyer_id?: string | null
          chain_id?: number
          contract_address?: string | null
          created_at?: string
          currency?: string
          expires_at?: string | null
          highest_bid?: number | null
          highest_bidder_wallet?: string | null
          id?: string
          is_active?: boolean
          listing_type?: string
          marketplace_contract?: string | null
          nft_id?: string | null
          platform_fee?: number | null
          price: number
          reserve_price?: number | null
          seller_id?: string | null
          seller_wallet_address: string
          sold_at?: string | null
          start_price?: number | null
          token_id?: number | null
          transaction_hash?: string | null
          updated_at?: string
        }
        Update: {
          auction_end_time?: string | null
          auction_id?: number | null
          auction_start_time?: string | null
          buyer_id?: string | null
          chain_id?: number
          contract_address?: string | null
          created_at?: string
          currency?: string
          expires_at?: string | null
          highest_bid?: number | null
          highest_bidder_wallet?: string | null
          id?: string
          is_active?: boolean
          listing_type?: string
          marketplace_contract?: string | null
          nft_id?: string | null
          platform_fee?: number | null
          price?: number
          reserve_price?: number | null
          seller_id?: string | null
          seller_wallet_address?: string
          sold_at?: string | null
          start_price?: number | null
          token_id?: number | null
          transaction_hash?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_items_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "user_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_items_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "user_tracking_analytics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "marketplace_items_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_items_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "user_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_items_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "user_tracking_analytics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "marketplace_items_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mystery_box_fulfillment_queue: {
        Row: {
          created_at: string
          fulfilled_at: string | null
          fulfilled_by: string | null
          fulfillment_notes: string | null
          id: string
          purchase_id: string
          reward_id: string | null
          reward_name: string
          reward_type: string
          status: string
          transaction_hash: string | null
          updated_at: string
          user_wallet: string
          value_data: Json
        }
        Insert: {
          created_at?: string
          fulfilled_at?: string | null
          fulfilled_by?: string | null
          fulfillment_notes?: string | null
          id?: string
          purchase_id: string
          reward_id?: string | null
          reward_name: string
          reward_type: string
          status?: string
          transaction_hash?: string | null
          updated_at?: string
          user_wallet: string
          value_data?: Json
        }
        Update: {
          created_at?: string
          fulfilled_at?: string | null
          fulfilled_by?: string | null
          fulfillment_notes?: string | null
          id?: string
          purchase_id?: string
          reward_id?: string | null
          reward_name?: string
          reward_type?: string
          status?: string
          transaction_hash?: string | null
          updated_at?: string
          user_wallet?: string
          value_data?: Json
        }
        Relationships: [
          {
            foreignKeyName: "mystery_box_fulfillment_queue_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "user_mystery_boxes"
            referencedColumns: ["id"]
          },
        ]
      }
      mystery_box_items: {
        Row: {
          box_id: string
          created_at: string
          description: string | null
          drop_weight: number
          id: string
          image_url: string | null
          is_active: boolean
          item_type: string
          name: string
          rarity: string
          updated_at: string
          value_data: Json | null
        }
        Insert: {
          box_id: string
          created_at?: string
          description?: string | null
          drop_weight?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          item_type: string
          name: string
          rarity: string
          updated_at?: string
          value_data?: Json | null
        }
        Update: {
          box_id?: string
          created_at?: string
          description?: string | null
          drop_weight?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          item_type?: string
          name?: string
          rarity?: string
          updated_at?: string
          value_data?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "mystery_box_items_box_id_fkey"
            columns: ["box_id"]
            isOneToOne: false
            referencedRelation: "mystery_boxes"
            referencedColumns: ["id"]
          },
        ]
      }
      mystery_boxes: {
        Row: {
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          lp_cost: number
          name: string
          priority: number
          stock_limit: number | null
          stock_remaining: number | null
          theme_color: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          lp_cost: number
          name: string
          priority?: number
          stock_limit?: number | null
          stock_remaining?: number | null
          theme_color?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          lp_cost?: number
          name?: string
          priority?: number
          stock_limit?: number | null
          stock_remaining?: number | null
          theme_color?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      nft_commissions: {
        Row: {
          collection_address: string
          commission_percentage: number
          commission_type: string
          created_at: string | null
          id: string
          recipient_address: string
          token_id: string
          updated_at: string | null
        }
        Insert: {
          collection_address: string
          commission_percentage?: number
          commission_type?: string
          created_at?: string | null
          id?: string
          recipient_address: string
          token_id: string
          updated_at?: string | null
        }
        Update: {
          collection_address?: string
          commission_percentage?: number
          commission_type?: string
          created_at?: string | null
          id?: string
          recipient_address?: string
          token_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      nft_likes: {
        Row: {
          collection_address: string | null
          created_at: string
          id: string
          nft_id: string | null
          token_id: number | null
          user_id: string
        }
        Insert: {
          collection_address?: string | null
          created_at?: string
          id?: string
          nft_id?: string | null
          token_id?: number | null
          user_id: string
        }
        Update: {
          collection_address?: string | null
          created_at?: string
          id?: string
          nft_id?: string | null
          token_id?: number | null
          user_id?: string
        }
        Relationships: []
      }
      nft_metadata: {
        Row: {
          attributes: Json | null
          chain_id: number | null
          collection_address: string
          created_at: string | null
          description: string | null
          id: string
          image_url: string | null
          is_listed: boolean | null
          last_synced_at: string | null
          marketplace_contract: string | null
          metadata_uri: string | null
          name: string | null
          owner_address: string
          price: number | null
          seller_address: string | null
          token_id: number
          updated_at: string | null
        }
        Insert: {
          attributes?: Json | null
          chain_id?: number | null
          collection_address: string
          created_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          is_listed?: boolean | null
          last_synced_at?: string | null
          marketplace_contract?: string | null
          metadata_uri?: string | null
          name?: string | null
          owner_address: string
          price?: number | null
          seller_address?: string | null
          token_id: number
          updated_at?: string | null
        }
        Update: {
          attributes?: Json | null
          chain_id?: number | null
          collection_address?: string
          created_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          is_listed?: boolean | null
          last_synced_at?: string | null
          marketplace_contract?: string | null
          metadata_uri?: string | null
          name?: string | null
          owner_address?: string
          price?: number | null
          seller_address?: string | null
          token_id?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      nft_staking_rewards: {
        Row: {
          apy_rate: number
          collection_address: string
          created_at: string | null
          id: string
          is_active: boolean | null
          last_reward_claim: string | null
          pending_rewards: number | null
          stake_start_time: string
          staker_wallet: string
          token_id: number
          total_rewards_earned: number | null
          updated_at: string | null
        }
        Insert: {
          apy_rate?: number
          collection_address: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          last_reward_claim?: string | null
          pending_rewards?: number | null
          stake_start_time: string
          staker_wallet: string
          token_id: number
          total_rewards_earned?: number | null
          updated_at?: string | null
        }
        Update: {
          apy_rate?: number
          collection_address?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          last_reward_claim?: string | null
          pending_rewards?: number | null
          stake_start_time?: string
          staker_wallet?: string
          token_id?: number
          total_rewards_earned?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      nft_sync_status: {
        Row: {
          collection_address: string
          created_at: string | null
          id: string
          last_error: string | null
          status: string | null
          sync_completed_at: string | null
          sync_started_at: string | null
          tokens_failed: number | null
          tokens_synced: number | null
          total_tokens: number | null
        }
        Insert: {
          collection_address: string
          created_at?: string | null
          id?: string
          last_error?: string | null
          status?: string | null
          sync_completed_at?: string | null
          sync_started_at?: string | null
          tokens_failed?: number | null
          tokens_synced?: number | null
          total_tokens?: number | null
        }
        Update: {
          collection_address?: string
          created_at?: string | null
          id?: string
          last_error?: string | null
          status?: string | null
          sync_completed_at?: string | null
          sync_started_at?: string | null
          tokens_failed?: number | null
          tokens_synced?: number | null
          total_tokens?: number | null
        }
        Relationships: []
      }
      nft_views: {
        Row: {
          collection_address: string | null
          created_at: string
          id: string
          ip_address: string | null
          nft_id: string | null
          token_id: number | null
          user_id: string | null
        }
        Insert: {
          collection_address?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          nft_id?: string | null
          token_id?: number | null
          user_id?: string | null
        }
        Update: {
          collection_address?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          nft_id?: string | null
          token_id?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          collection_address: string | null
          created_at: string | null
          currency: string | null
          from_address: string | null
          id: string
          is_read: boolean | null
          message: string
          nft_image_url: string | null
          nft_name: string | null
          price: string | null
          title: string
          to_address: string | null
          token_id: string | null
          transaction_hash: string | null
          type: string
          user_id: string
        }
        Insert: {
          collection_address?: string | null
          created_at?: string | null
          currency?: string | null
          from_address?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          nft_image_url?: string | null
          nft_name?: string | null
          price?: string | null
          title: string
          to_address?: string | null
          token_id?: string | null
          transaction_hash?: string | null
          type: string
          user_id: string
        }
        Update: {
          collection_address?: string | null
          created_at?: string | null
          currency?: string | null
          from_address?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          nft_image_url?: string | null
          nft_name?: string | null
          price?: string | null
          title?: string
          to_address?: string | null
          token_id?: string | null
          transaction_hash?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tracking_analytics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      phase_allowlist: {
        Row: {
          added_by_wallet: string
          contract_address: string
          created_at: string
          id: string
          notes: string | null
          phase_id: number
          wallet_address: string
        }
        Insert: {
          added_by_wallet: string
          contract_address: string
          created_at?: string
          id?: string
          notes?: string | null
          phase_id: number
          wallet_address: string
        }
        Update: {
          added_by_wallet?: string
          contract_address?: string
          created_at?: string
          id?: string
          notes?: string | null
          phase_id?: number
          wallet_address?: string
        }
        Relationships: []
      }
      platform_fees: {
        Row: {
          buyer_address: string | null
          collection_address: string | null
          created_at: string
          currency: string
          fee_amount: number
          id: string
          seller_address: string | null
          token_id: number | null
          total_sale_amount: number | null
          transaction_hash: string | null
          transaction_type: string
        }
        Insert: {
          buyer_address?: string | null
          collection_address?: string | null
          created_at?: string
          currency?: string
          fee_amount: number
          id?: string
          seller_address?: string | null
          token_id?: number | null
          total_sale_amount?: number | null
          transaction_hash?: string | null
          transaction_type: string
        }
        Update: {
          buyer_address?: string | null
          collection_address?: string | null
          created_at?: string
          currency?: string
          fee_amount?: number
          id?: string
          seller_address?: string | null
          token_id?: number | null
          total_sale_amount?: number | null
          transaction_hash?: string | null
          transaction_type?: string
        }
        Relationships: []
      }
      public_contracts: {
        Row: {
          contract_address: string
          contract_name: string | null
          contract_symbol: string | null
          contract_type: string
          created_at: string | null
          first_seen_block: number | null
          id: string
          is_verified: boolean | null
          last_synced_at: string | null
          metadata: Json | null
          owner_count: number | null
          total_supply: number | null
          updated_at: string | null
        }
        Insert: {
          contract_address: string
          contract_name?: string | null
          contract_symbol?: string | null
          contract_type: string
          created_at?: string | null
          first_seen_block?: number | null
          id?: string
          is_verified?: boolean | null
          last_synced_at?: string | null
          metadata?: Json | null
          owner_count?: number | null
          total_supply?: number | null
          updated_at?: string | null
        }
        Update: {
          contract_address?: string
          contract_name?: string | null
          contract_symbol?: string | null
          contract_type?: string
          created_at?: string | null
          first_seen_block?: number | null
          id?: string
          is_verified?: boolean | null
          last_synced_at?: string | null
          metadata?: Json | null
          owner_count?: number | null
          total_supply?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      raffle_entries: {
        Row: {
          created_at: string
          id: string
          last_checked_at: string | null
          raffle_id: string
          ticket_count: number
          updated_at: string
          user_wallet: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_checked_at?: string | null
          raffle_id: string
          ticket_count?: number
          updated_at?: string
          user_wallet: string
        }
        Update: {
          created_at?: string
          id?: string
          last_checked_at?: string | null
          raffle_id?: string
          ticket_count?: number
          updated_at?: string
          user_wallet?: string
        }
        Relationships: [
          {
            foreignKeyName: "raffle_entries_raffle_id_fkey"
            columns: ["raffle_id"]
            isOneToOne: false
            referencedRelation: "raffles"
            referencedColumns: ["id"]
          },
        ]
      }
      raffle_winners: {
        Row: {
          created_at: string
          id: string
          prize_description: string | null
          prize_share: number | null
          raffle_id: string
          random_block_number: number | null
          random_seed: string | null
          ticket_count: number | null
          total_entries: number | null
          winner_name: string
          winner_wallet: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          prize_description?: string | null
          prize_share?: number | null
          raffle_id: string
          random_block_number?: number | null
          random_seed?: string | null
          ticket_count?: number | null
          total_entries?: number | null
          winner_name: string
          winner_wallet?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          prize_description?: string | null
          prize_share?: number | null
          raffle_id?: string
          random_block_number?: number | null
          random_seed?: string | null
          ticket_count?: number | null
          total_entries?: number | null
          winner_name?: string
          winner_wallet?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "raffle_winners_raffle_id_fkey"
            columns: ["raffle_id"]
            isOneToOne: false
            referencedRelation: "raffles"
            referencedColumns: ["id"]
          },
        ]
      }
      raffles: {
        Row: {
          admin_notes: string | null
          banner_image_url: string | null
          claim_deadline: string | null
          claim_status: string | null
          created_at: string
          custom_prize: string | null
          description: string | null
          end_date: string
          g_token_prize: number | null
          id: string
          is_featured: boolean
          lp_cost_per_ticket: number | null
          max_tickets_per_user: number | null
          prize_description: string
          prize_image_url: string | null
          processing_started_at: string | null
          random_block_number: number | null
          random_seed: string | null
          start_date: string
          status: string
          title: string
          total_entries: number
          total_lp_spent: number | null
          updated_at: string
          winner_ticket_count: number | null
          winner_wallet: string | null
        }
        Insert: {
          admin_notes?: string | null
          banner_image_url?: string | null
          claim_deadline?: string | null
          claim_status?: string | null
          created_at?: string
          custom_prize?: string | null
          description?: string | null
          end_date: string
          g_token_prize?: number | null
          id?: string
          is_featured?: boolean
          lp_cost_per_ticket?: number | null
          max_tickets_per_user?: number | null
          prize_description: string
          prize_image_url?: string | null
          processing_started_at?: string | null
          random_block_number?: number | null
          random_seed?: string | null
          start_date: string
          status?: string
          title: string
          total_entries?: number
          total_lp_spent?: number | null
          updated_at?: string
          winner_ticket_count?: number | null
          winner_wallet?: string | null
        }
        Update: {
          admin_notes?: string | null
          banner_image_url?: string | null
          claim_deadline?: string | null
          claim_status?: string | null
          created_at?: string
          custom_prize?: string | null
          description?: string | null
          end_date?: string
          g_token_prize?: number | null
          id?: string
          is_featured?: boolean
          lp_cost_per_ticket?: number | null
          max_tickets_per_user?: number | null
          prize_description?: string
          prize_image_url?: string | null
          processing_started_at?: string | null
          random_block_number?: number | null
          random_seed?: string | null
          start_date?: string
          status?: string
          title?: string
          total_entries?: number
          total_lp_spent?: number | null
          updated_at?: string
          winner_ticket_count?: number | null
          winner_wallet?: string | null
        }
        Relationships: []
      }
      reward_cards: {
        Row: {
          banner_image_url: string | null
          button_text: string
          created_at: string | null
          description: string | null
          display_order: number
          gradient_from: string | null
          gradient_to: string | null
          id: string
          image_url: string | null
          interval_type: string
          interval_value: number
          is_active: boolean
          is_featured: boolean
          lp_amount: number
          requirement_type: string
          requirement_value: Json | null
          section_id: string
          title: string
          total_claims: number
          total_lp_distributed: number
          updated_at: string | null
        }
        Insert: {
          banner_image_url?: string | null
          button_text?: string
          created_at?: string | null
          description?: string | null
          display_order?: number
          gradient_from?: string | null
          gradient_to?: string | null
          id?: string
          image_url?: string | null
          interval_type?: string
          interval_value?: number
          is_active?: boolean
          is_featured?: boolean
          lp_amount?: number
          requirement_type?: string
          requirement_value?: Json | null
          section_id: string
          title: string
          total_claims?: number
          total_lp_distributed?: number
          updated_at?: string | null
        }
        Update: {
          banner_image_url?: string | null
          button_text?: string
          created_at?: string | null
          description?: string | null
          display_order?: number
          gradient_from?: string | null
          gradient_to?: string | null
          id?: string
          image_url?: string | null
          interval_type?: string
          interval_value?: number
          is_active?: boolean
          is_featured?: boolean
          lp_amount?: number
          requirement_type?: string
          requirement_value?: Json | null
          section_id?: string
          title?: string
          total_claims?: number
          total_lp_distributed?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reward_cards_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "reward_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_claims: {
        Row: {
          bootcamp_amount: number
          card_id: string
          claim_amount: number
          claimed_at: string
          completed_at: string | null
          created_at: string
          discord_id: string | null
          engagement_amount: number
          id: string
          lp_awarded: number
          next_claim_at: string | null
          notes: string | null
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          staking_amount: number
          status: string
          transaction_hash: string | null
          updated_at: string
          user_wallet: string
        }
        Insert: {
          bootcamp_amount?: number
          card_id: string
          claim_amount?: number
          claimed_at?: string
          completed_at?: string | null
          created_at?: string
          discord_id?: string | null
          engagement_amount?: number
          id?: string
          lp_awarded?: number
          next_claim_at?: string | null
          notes?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          staking_amount?: number
          status?: string
          transaction_hash?: string | null
          updated_at?: string
          user_wallet: string
        }
        Update: {
          bootcamp_amount?: number
          card_id?: string
          claim_amount?: number
          claimed_at?: string
          completed_at?: string | null
          created_at?: string
          discord_id?: string | null
          engagement_amount?: number
          id?: string
          lp_awarded?: number
          next_claim_at?: string | null
          notes?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          staking_amount?: number
          status?: string
          transaction_hash?: string | null
          updated_at?: string
          user_wallet?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_claims_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "reward_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_pool: {
        Row: {
          animation_url: string | null
          created_at: string
          description: string | null
          display_order: number
          glow_color: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          rarity: string
          reward_type: string
          stock_limit: number | null
          stock_remaining: number | null
          updated_at: string
          value_data: Json
        }
        Insert: {
          animation_url?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          glow_color?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          rarity?: string
          reward_type: string
          stock_limit?: number | null
          stock_remaining?: number | null
          updated_at?: string
          value_data?: Json
        }
        Update: {
          animation_url?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          glow_color?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          rarity?: string
          reward_type?: string
          stock_limit?: number | null
          stock_remaining?: number | null
          updated_at?: string
          value_data?: Json
        }
        Relationships: []
      }
      reward_sections: {
        Row: {
          badge_text: string | null
          created_at: string | null
          description: string | null
          display_order: number
          icon: string
          id: string
          is_active: boolean
          slug: string
          title: string
          updated_at: string | null
        }
        Insert: {
          badge_text?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number
          icon?: string
          id?: string
          is_active?: boolean
          slug: string
          title: string
          updated_at?: string | null
        }
        Update: {
          badge_text?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number
          icon?: string
          id?: string
          is_active?: boolean
          slug?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      spotlight_items: {
        Row: {
          button_text: string | null
          created_at: string
          description: string | null
          id: string
          image_url: string
          is_active: boolean
          priority: number
          subtitle: string | null
          target_url: string
          title: string
          updated_at: string
        }
        Insert: {
          button_text?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url: string
          is_active?: boolean
          priority?: number
          subtitle?: string | null
          target_url: string
          title: string
          updated_at?: string
        }
        Update: {
          button_text?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string
          is_active?: boolean
          priority?: number
          subtitle?: string | null
          target_url?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          created_at: string | null
          id: string
          is_admin: boolean | null
          message: string
          sender_wallet: string
          ticket_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_admin?: boolean | null
          message: string
          sender_wallet: string
          ticket_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_admin?: boolean | null
          message?: string
          sender_wallet?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_admin_wallet: string | null
          category: string | null
          created_at: string | null
          id: string
          last_admin_response_at: string | null
          last_message_at: string | null
          priority: Database["public"]["Enums"]["support_priority"] | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["support_ticket_status"] | null
          subject: string
          updated_at: string | null
          user_wallet: string
        }
        Insert: {
          assigned_admin_wallet?: string | null
          category?: string | null
          created_at?: string | null
          id?: string
          last_admin_response_at?: string | null
          last_message_at?: string | null
          priority?: Database["public"]["Enums"]["support_priority"] | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["support_ticket_status"] | null
          subject: string
          updated_at?: string | null
          user_wallet: string
        }
        Update: {
          assigned_admin_wallet?: string | null
          category?: string | null
          created_at?: string | null
          id?: string
          last_admin_response_at?: string | null
          last_message_at?: string | null
          priority?: Database["public"]["Enums"]["support_priority"] | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["support_ticket_status"] | null
          subject?: string
          updated_at?: string | null
          user_wallet?: string
        }
        Relationships: []
      }
      upcoming_projects: {
        Row: {
          category: string | null
          contract_address: string | null
          created_at: string
          creator_wallet: string
          currency: string | null
          custom_mint_url: string | null
          description: string | null
          featured: boolean | null
          followers: number | null
          id: string
          image_url: string | null
          is_live: boolean | null
          mint_date: string | null
          mint_price: number | null
          social_links: Json | null
          title: string
          total_supply: number | null
          updated_at: string
        }
        Insert: {
          category?: string | null
          contract_address?: string | null
          created_at?: string
          creator_wallet: string
          currency?: string | null
          custom_mint_url?: string | null
          description?: string | null
          featured?: boolean | null
          followers?: number | null
          id?: string
          image_url?: string | null
          is_live?: boolean | null
          mint_date?: string | null
          mint_price?: number | null
          social_links?: Json | null
          title: string
          total_supply?: number | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          contract_address?: string | null
          created_at?: string
          creator_wallet?: string
          currency?: string | null
          custom_mint_url?: string | null
          description?: string | null
          featured?: boolean | null
          followers?: number | null
          id?: string
          image_url?: string | null
          is_live?: boolean | null
          mint_date?: string | null
          mint_price?: number | null
          social_links?: Json | null
          title?: string
          total_supply?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          created_at: string | null
          current_tier: string
          id: string
          last_checked_at: string | null
          lp_multiplier: number
          owned_collections: string[] | null
          tier_level: number
          updated_at: string | null
          user_address: string
        }
        Insert: {
          created_at?: string | null
          current_tier: string
          id?: string
          last_checked_at?: string | null
          lp_multiplier?: number
          owned_collections?: string[] | null
          tier_level?: number
          updated_at?: string | null
          user_address: string
        }
        Update: {
          created_at?: string | null
          current_tier?: string
          id?: string
          last_checked_at?: string | null
          lp_multiplier?: number
          owned_collections?: string[] | null
          tier_level?: number
          updated_at?: string | null
          user_address?: string
        }
        Relationships: []
      }
      user_bootcamp_progress: {
        Row: {
          class_id: string
          completed: boolean
          completed_at: string | null
          id: string
          started_at: string
          updated_at: string
          user_address: string
          watch_progress: number
          xp_earned: number
        }
        Insert: {
          class_id: string
          completed?: boolean
          completed_at?: string | null
          id?: string
          started_at?: string
          updated_at?: string
          user_address: string
          watch_progress?: number
          xp_earned?: number
        }
        Update: {
          class_id?: string
          completed?: boolean
          completed_at?: string | null
          id?: string
          started_at?: string
          updated_at?: string
          user_address?: string
          watch_progress?: number
          xp_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_bootcamp_progress_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "bootcamp_classes"
            referencedColumns: ["id"]
          },
        ]
      }
      user_commissions: {
        Row: {
          claimed_engagement_rewards: number | null
          claimed_sales_commission: number | null
          claimed_staking_rewards: number | null
          created_at: string | null
          id: string
          last_claim_date: string | null
          lifetime_claimed: number | null
          pending_engagement_rewards: number | null
          pending_sales_commission: number | null
          pending_staking_rewards: number | null
          total_all_rewards: number | null
          total_engagement_rewards: number | null
          total_sales_commission: number | null
          total_staking_rewards: number | null
          updated_at: string | null
          user_wallet: string
        }
        Insert: {
          claimed_engagement_rewards?: number | null
          claimed_sales_commission?: number | null
          claimed_staking_rewards?: number | null
          created_at?: string | null
          id?: string
          last_claim_date?: string | null
          lifetime_claimed?: number | null
          pending_engagement_rewards?: number | null
          pending_sales_commission?: number | null
          pending_staking_rewards?: number | null
          total_all_rewards?: number | null
          total_engagement_rewards?: number | null
          total_sales_commission?: number | null
          total_staking_rewards?: number | null
          updated_at?: string | null
          user_wallet: string
        }
        Update: {
          claimed_engagement_rewards?: number | null
          claimed_sales_commission?: number | null
          claimed_staking_rewards?: number | null
          created_at?: string | null
          id?: string
          last_claim_date?: string | null
          lifetime_claimed?: number | null
          pending_engagement_rewards?: number | null
          pending_sales_commission?: number | null
          pending_staking_rewards?: number | null
          total_all_rewards?: number | null
          total_engagement_rewards?: number | null
          total_sales_commission?: number | null
          total_staking_rewards?: number | null
          updated_at?: string | null
          user_wallet?: string
        }
        Relationships: []
      }
      user_contracts: {
        Row: {
          banner_image: string | null
          base_uri: string | null
          category: string | null
          chain_id: number
          collection_page_priority: number | null
          contract_address: string
          contract_name: string
          contract_symbol: string
          created_at: string
          deployed_at: string
          deployment_tx_hash: string | null
          display_image: string | null
          display_priority: number | null
          factory_version: string | null
          hero_priority: number | null
          homepage_priority: number | null
          hot_priority: number | null
          id: string
          is_featured: boolean | null
          is_public: boolean | null
          is_spotlight: boolean | null
          is_verified: boolean | null
          lp_cost: number | null
          lp_enabled: boolean | null
          lp_minting_enabled: boolean | null
          lp_price: number | null
          max_supply: number
          mint_end_date: string | null
          mint_limit_per_wallet: number | null
          mint_price: number
          mint_start_date: string | null
          new_priority: number | null
          royalty_fee: number
          social_links: Json | null
          spotlight_action: string | null
          spotlight_button_text: string | null
          spotlight_description: string | null
          spotlight_image: string | null
          spotlight_priority: number | null
          spotlight_title: string | null
          spotlight_type: string | null
          spotlight_url: string | null
          stats_priority: number | null
          total_minted: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          banner_image?: string | null
          base_uri?: string | null
          category?: string | null
          chain_id?: number
          collection_page_priority?: number | null
          contract_address: string
          contract_name: string
          contract_symbol: string
          created_at?: string
          deployed_at?: string
          deployment_tx_hash?: string | null
          display_image?: string | null
          display_priority?: number | null
          factory_version?: string | null
          hero_priority?: number | null
          homepage_priority?: number | null
          hot_priority?: number | null
          id?: string
          is_featured?: boolean | null
          is_public?: boolean | null
          is_spotlight?: boolean | null
          is_verified?: boolean | null
          lp_cost?: number | null
          lp_enabled?: boolean | null
          lp_minting_enabled?: boolean | null
          lp_price?: number | null
          max_supply: number
          mint_end_date?: string | null
          mint_limit_per_wallet?: number | null
          mint_price?: number
          mint_start_date?: string | null
          new_priority?: number | null
          royalty_fee?: number
          social_links?: Json | null
          spotlight_action?: string | null
          spotlight_button_text?: string | null
          spotlight_description?: string | null
          spotlight_image?: string | null
          spotlight_priority?: number | null
          spotlight_title?: string | null
          spotlight_type?: string | null
          spotlight_url?: string | null
          stats_priority?: number | null
          total_minted?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          banner_image?: string | null
          base_uri?: string | null
          category?: string | null
          chain_id?: number
          collection_page_priority?: number | null
          contract_address?: string
          contract_name?: string
          contract_symbol?: string
          created_at?: string
          deployed_at?: string
          deployment_tx_hash?: string | null
          display_image?: string | null
          display_priority?: number | null
          factory_version?: string | null
          hero_priority?: number | null
          homepage_priority?: number | null
          hot_priority?: number | null
          id?: string
          is_featured?: boolean | null
          is_public?: boolean | null
          is_spotlight?: boolean | null
          is_verified?: boolean | null
          lp_cost?: number | null
          lp_enabled?: boolean | null
          lp_minting_enabled?: boolean | null
          lp_price?: number | null
          max_supply?: number
          mint_end_date?: string | null
          mint_limit_per_wallet?: number | null
          mint_price?: number
          mint_start_date?: string | null
          new_priority?: number | null
          royalty_fee?: number
          social_links?: Json | null
          spotlight_action?: string | null
          spotlight_button_text?: string | null
          spotlight_description?: string | null
          spotlight_image?: string | null
          spotlight_priority?: number | null
          spotlight_title?: string | null
          spotlight_type?: string | null
          spotlight_url?: string | null
          stats_priority?: number | null
          total_minted?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_contracts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_contracts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tracking_analytics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_contracts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "user_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "user_tracking_analytics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "user_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "user_tracking_analytics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_mystery_boxes: {
        Row: {
          box_id: string
          can_open_at: string | null
          claimed_at: string | null
          cooldown_minutes: number
          created_at: string
          id: string
          item_id: string | null
          item_snapshot: Json | null
          items_won: Json | null
          lp_cost: number
          opened_at: string | null
          purchased_at: string
          status: string
          updated_at: string
          user_wallet: string
        }
        Insert: {
          box_id: string
          can_open_at?: string | null
          claimed_at?: string | null
          cooldown_minutes?: number
          created_at?: string
          id?: string
          item_id?: string | null
          item_snapshot?: Json | null
          items_won?: Json | null
          lp_cost: number
          opened_at?: string | null
          purchased_at?: string
          status?: string
          updated_at?: string
          user_wallet: string
        }
        Update: {
          box_id?: string
          can_open_at?: string | null
          claimed_at?: string | null
          cooldown_minutes?: number
          created_at?: string
          id?: string
          item_id?: string | null
          item_snapshot?: Json | null
          items_won?: Json | null
          lp_cost?: number
          opened_at?: string | null
          purchased_at?: string
          status?: string
          updated_at?: string
          user_wallet?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_mystery_boxes_box_id_fkey"
            columns: ["box_id"]
            isOneToOne: false
            referencedRelation: "mystery_boxes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_mystery_boxes_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "mystery_box_items"
            referencedColumns: ["id"]
          },
        ]
      }
      user_xp_totals: {
        Row: {
          classes_completed: number
          current_level: number
          total_xp: number
          updated_at: string
          user_address: string
        }
        Insert: {
          classes_completed?: number
          current_level?: number
          total_xp?: number
          updated_at?: string
          user_address: string
        }
        Update: {
          classes_completed?: number
          current_level?: number
          total_xp?: number
          updated_at?: string
          user_address?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          cached_followers_count: number | null
          cached_portfolio_value: number | null
          collections_deployed: number | null
          created_at: string
          creator_profile_priority: number | null
          discord_id: string | null
          discord_username: string | null
          dismissed_onboarding: boolean | null
          display_name: string | null
          galxe_passport_id: string | null
          galxe_passport_verified: boolean | null
          has_g_domain: boolean | null
          id: string
          instagram_url: string | null
          is_verified_creator: boolean | null
          nfts_bought: number | null
          nfts_sold: number | null
          privacy_settings: Json | null
          profile_completed: boolean | null
          stats_last_updated_at: string | null
          twitter_url: string | null
          updated_at: string
          verification_date: string | null
          wallet_address: string
          website_url: string | null
        }
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          cached_followers_count?: number | null
          cached_portfolio_value?: number | null
          collections_deployed?: number | null
          created_at?: string
          creator_profile_priority?: number | null
          discord_id?: string | null
          discord_username?: string | null
          dismissed_onboarding?: boolean | null
          display_name?: string | null
          galxe_passport_id?: string | null
          galxe_passport_verified?: boolean | null
          has_g_domain?: boolean | null
          id?: string
          instagram_url?: string | null
          is_verified_creator?: boolean | null
          nfts_bought?: number | null
          nfts_sold?: number | null
          privacy_settings?: Json | null
          profile_completed?: boolean | null
          stats_last_updated_at?: string | null
          twitter_url?: string | null
          updated_at?: string
          verification_date?: string | null
          wallet_address: string
          website_url?: string | null
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          cached_followers_count?: number | null
          cached_portfolio_value?: number | null
          collections_deployed?: number | null
          created_at?: string
          creator_profile_priority?: number | null
          discord_id?: string | null
          discord_username?: string | null
          dismissed_onboarding?: boolean | null
          display_name?: string | null
          galxe_passport_id?: string | null
          galxe_passport_verified?: boolean | null
          has_g_domain?: boolean | null
          id?: string
          instagram_url?: string | null
          is_verified_creator?: boolean | null
          nfts_bought?: number | null
          nfts_sold?: number | null
          privacy_settings?: Json | null
          profile_completed?: boolean | null
          stats_last_updated_at?: string | null
          twitter_url?: string | null
          updated_at?: string
          verification_date?: string | null
          wallet_address?: string
          website_url?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      active_collection_offers: {
        Row: {
          collection_address: string | null
          collection_image: string | null
          collection_name: string | null
          created_at: string | null
          expires_at: string | null
          id: string | null
          marketplace: string | null
          offer_id: number | null
          offer_price: number | null
          offeror_address: string | null
          offeror_avatar: string | null
          offeror_username: string | null
          quantity: number | null
          remaining_quantity: number | null
          transaction_hash: string | null
        }
        Relationships: []
      }
      homepage_collections_priority: {
        Row: {
          collection_name: string | null
          collection_symbol: string | null
          contract_address: string | null
          created_at: string | null
          deployer_address: string | null
          homepage_priority: number | null
          is_external: boolean | null
          is_featured: boolean | null
          is_lumio_factory: boolean | null
          profile_image: string | null
        }
        Relationships: []
      }
      nft_enriched_view: {
        Row: {
          active_marketplace: string | null
          attributes: Json | null
          buyer_address: string | null
          collection_address: string | null
          collection_is_verified: boolean | null
          created_at: string | null
          description: string | null
          effective_price: number | null
          external_block_number: number | null
          external_buyer_address: string | null
          external_is_active: boolean | null
          external_list_id: number | null
          external_listing_status: string | null
          external_listing_type: string | null
          external_marketplace_id: string | null
          external_marketplace_name: string | null
          external_marketplace_price: number | null
          external_seller_address: string | null
          external_tx_hash: string | null
          has_active_listing: boolean | null
          id: string | null
          image_url: string | null
          is_listed: boolean | null
          last_synced_at: string | null
          list_id: number | null
          listing_status: string | null
          listing_type: string | null
          lumio_contract_address: string | null
          lumio_is_active: boolean | null
          lumio_listing_type: string | null
          lumio_marketplace_id: string | null
          lumio_marketplace_price: number | null
          lumio_seller_address: string | null
          lumio_token_id: number | null
          marketplace_block: number | null
          marketplace_id: string | null
          marketplace_is_active: boolean | null
          marketplace_name: string | null
          marketplace_price: number | null
          marketplace_tx_hash: string | null
          metadata_uri: string | null
          name: string | null
          nft_price: number | null
          owner_address: string | null
          seller_address: string | null
          token_id: number | null
          updated_at: string | null
        }
        Relationships: []
      }
      user_public_profiles: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          created_at: string | null
          display_name: string | null
          id: string | null
          is_verified_creator: boolean | null
        }
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          created_at?: string | null
          display_name?: string | null
          id?: string | null
          is_verified_creator?: boolean | null
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          created_at?: string | null
          display_name?: string | null
          id?: string | null
          is_verified_creator?: boolean | null
        }
        Relationships: []
      }
      user_tracking_analytics: {
        Row: {
          collections_auctioned: number | null
          collections_bought_from: number | null
          collections_listed_from: number | null
          collections_minted_from: number | null
          collections_sold_from: number | null
          deployed_collection_names: string[] | null
          display_name: string | null
          last_activity_time: string | null
          last_auction_start_time: string | null
          last_auction_won_time: string | null
          last_deploy_time: string | null
          last_list_time: string | null
          last_mint_time: string | null
          last_purchase_time: string | null
          last_sale_time: string | null
          total_auction_spent: number | null
          total_auctions_started: number | null
          total_auctions_won: number | null
          total_collections_deployed: number | null
          total_earned: number | null
          total_listings: number | null
          total_mints: number | null
          total_purchases: number | null
          total_sales: number | null
          total_spent: number | null
          user_id: string | null
          user_joined_at: string | null
          wallet_address: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      add_raffle_winner: {
        Args: {
          p_prize_share?: number
          p_raffle_id: string
          p_winner_name: string
          p_winner_wallet?: string
        }
        Returns: Json
      }
      auto_assign_box_rewards: { Args: { p_box_id: string }; Returns: Json }
      bulk_add_phase_allowlist: {
        Args: {
          added_by: string
          addresses: string[]
          contract_addr: string
          phase: number
        }
        Returns: number
      }
      buy_raffle_tickets: {
        Args: {
          p_raffle_id: string
          p_ticket_count: number
          p_transaction_id?: string
          p_wallet_address: string
        }
        Returns: Json
      }
      calculate_external_collection_floor_price: {
        Args: { p_collection_address: string }
        Returns: number
      }
      calculate_staking_rewards: {
        Args: {
          p_collection_address: string
          p_staker_wallet: string
          p_token_id: number
        }
        Returns: number
      }
      calculate_user_badge_tier: {
        Args: { wallet_address: string }
        Returns: {
          lp_multiplier: number
          owned_collections: string[]
          tier_level: number
          tier_name: string
        }[]
      }
      can_claim_badge_lp: {
        Args: { p_tier_name: string; p_user_address: string }
        Returns: {
          can_claim: boolean
          cooldown_active: boolean
          last_claimed_at: string
          next_claim_at: string
          time_remaining_ms: number
        }[]
      }
      can_view_user_profile: {
        Args: { target_user_id: string; viewer_wallet: string }
        Returns: boolean
      }
      can_wallet_mint: {
        Args: {
          p_amount?: number
          p_collection_address: string
          p_wallet_address: string
        }
        Returns: Json
      }
      check_profile_completion: {
        Args: { user_row: Database["public"]["Tables"]["users"]["Row"] }
        Returns: boolean
      }
      check_reward_eligibility: {
        Args: {
          p_card_id: string
          p_discord_id?: string
          p_wallet_address: string
        }
        Returns: Json
      }
      claim_badge_lp: {
        Args: { p_tier_name: string; p_user_address: string }
        Returns: {
          message: string
          next_claim_at: string
          points_awarded: number
          success: boolean
        }[]
      }
      claim_mystery_box_reward:
        | { Args: { p_purchase_id: string }; Returns: Json }
        | {
            Args: { p_purchase_id: string; p_wallet_address: string }
            Returns: Json
          }
      cleanup_duplicate_activities: {
        Args: never
        Returns: {
          activity_type: string
          duplicates_removed: number
        }[]
      }
      cleanup_floor_price_cache: { Args: never; Returns: undefined }
      complete_reward_claim: {
        Args: {
          p_admin_wallet: string
          p_claim_id: string
          p_transaction_hash: string
        }
        Returns: undefined
      }
      contract_has_metadata: {
        Args: { contract_addr: string }
        Returns: boolean
      }
      decrement_offer_quantity: {
        Args: { p_marketplace?: string; p_offer_id: number }
        Returns: number
      }
      expire_lp_migration_reservations: { Args: never; Returns: number }
      fulfill_mystery_box_reward: {
        Args: {
          p_admin_wallet: string
          p_fulfillment_id: string
          p_notes?: string
          p_transaction_hash?: string
        }
        Returns: Json
      }
      game_lp_credit: {
        Args: {
          p_amount: number
          p_game_id: string
          p_reference: string
          p_type: string
          p_wallet: string
        }
        Returns: number
      }
      game_lp_debit: {
        Args: {
          p_amount: number
          p_game_id: string
          p_reference: string
          p_type: string
          p_wallet: string
        }
        Returns: number
      }
      game_open_wager: {
        Args: {
          p_api_key_id?: string
          p_game_id: string
          p_idempotency_key: string
          p_metadata?: Json
          p_session_type?: string
          p_wager: number
          p_wallet: string
        }
        Returns: {
          api_key_id: string | null
          created_at: string
          game_id: string
          id: string
          idempotency_key: string
          metadata: Json | null
          multiplier: number | null
          opened_at: string
          payout_lp: number
          session_type: string
          settled_at: string | null
          status: string
          user_wallet: string
          wager_lp: number
        }
        SetofOptions: {
          from: "*"
          to: "game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      game_refund_wager: {
        Args: { p_session_id: string }
        Returns: {
          api_key_id: string | null
          created_at: string
          game_id: string
          id: string
          idempotency_key: string
          metadata: Json | null
          multiplier: number | null
          opened_at: string
          payout_lp: number
          session_type: string
          settled_at: string | null
          status: string
          user_wallet: string
          wager_lp: number
        }
        SetofOptions: {
          from: "*"
          to: "game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      game_settle_wager: {
        Args: {
          p_multiplier?: number
          p_outcome: string
          p_payout?: number
          p_session_id: string
        }
        Returns: {
          api_key_id: string | null
          created_at: string
          game_id: string
          id: string
          idempotency_key: string
          metadata: Json | null
          multiplier: number | null
          opened_at: string
          payout_lp: number
          session_type: string
          settled_at: string | null
          status: string
          user_wallet: string
          wager_lp: number
        }
        SetofOptions: {
          from: "*"
          to: "game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_active_marketplace_items: {
        Args: never
        Returns: {
          auction_end_time: string
          contract_address: string
          created_at: string
          creator_wallet: string
          currency: string
          expires_at: string
          highest_bid: number
          highest_bidder_wallet: string
          listing_type: string
          marketplace_item_id: string
          nft_attributes: Json
          nft_description: string
          nft_id: string
          nft_image_url: string
          nft_name: string
          owner_wallet: string
          price: number
          seller_wallet: string
          token_id: number
          total_bids: number
        }[]
      }
      get_admin_messages_for_wallet: {
        Args: { p_limit?: number; p_wallet: string }
        Returns: {
          category: string
          created_at: string
          from_admin_wallet: string
          id: string
          is_read: boolean
          message: string
          metadata: Json
          priority: string
          read_at: string
          subject: string
        }[]
      }
      get_badge_lp_claim_systems: {
        Args: never
        Returns: {
          button_text: string
          enabled: boolean
          id: number
          interval_type: string
          interval_value: number
          points_amount: number
          tier_name: string
        }[]
      }
      get_bootcamp_signups: {
        Args: { p_limit?: number; p_offset?: number; p_verified_only?: boolean }
        Returns: {
          avatar_url: string
          collection_address: string
          collection_name: string
          created_at: string
          discord_link: string
          display_name: string
          full_name: string
          id: string
          is_verified: boolean
          project_name: string
          user_id: string
          verified_at: string
          wallet_address: string
        }[]
      }
      get_collection_price_changes: {
        Args: never
        Returns: {
          collection_address: string
          price_change_1h: number
          price_change_24h: number
          price_change_7d: number
        }[]
      }
      get_collection_statistics: {
        Args: never
        Returns: {
          collection_address: string
          collection_image: string
          collection_name: string
          floor_price: number
          listed_count: number
          price_change_1h: number
          price_change_24h: number
          price_change_30d: number
          price_change_7d: number
          total_holders: number
          total_supply: number
          total_volume: number
        }[]
      }
      get_collection_stats: {
        Args: { collection_addr: string }
        Returns: {
          floor_price: number
          listed_count: number
          total_nfts: number
          total_owners: number
          total_volume: number
        }[]
      }
      get_external_collection_marketplace_items: {
        Args: { p_collection_address: string }
        Returns: {
          block_number: number
          buyer_address: string
          collection_address: string
          created_at: string
          id: string
          is_active: boolean
          listing_status: string
          listing_type: string
          marketplace_name: string
          price: number
          seller_address: string
          token_id: string
          transaction_hash: string
          updated_at: string
        }[]
      }
      get_external_collection_stats: {
        Args: { p_collection_address: string }
        Returns: {
          avg_price: number
          collection_address: string
          floor_price: number
          total_listed: number
          total_volume: number
        }[]
      }
      get_featured_reward: { Args: never; Returns: Json }
      get_followed_creators_content: {
        Args: { user_wallet: string }
        Returns: {
          created_at: string
          creator_avatar_url: string
          creator_display_name: string
          creator_wallet: string
          is_listed: boolean
          nft_attributes: Json
          nft_description: string
          nft_id: string
          nft_image_url: string
          nft_name: string
          price: number
        }[]
      }
      get_global_activities:
        | {
            Args: never
            Returns: {
              activity_type: string
              collection_id: string
              collection_name: string
              created_at: string
              currency: string
              from_address: string
              id: string
              nft_id: string
              nft_name: string
              price: number
              to_address: string
              transaction_hash: string
              user_display_name: string
              user_id: string
              user_wallet: string
            }[]
          }
        | {
            Args: { p_limit?: number }
            Returns: {
              activity_type: string
              collection_address: string
              created_at: string
              currency: string
              from_address: string
              id: string
              nft_image_url: string
              nft_name: string
              price: number
              to_address: string
              token_id: number
              transaction_hash: string
              user_display_name: string
              user_id: string
              user_wallet: string
            }[]
          }
      get_launchpad_projects: {
        Args: {
          p_featured_only?: boolean
          p_limit?: number
          p_mode?: string
          p_status?: string
        }
        Returns: {
          creator_name: string
          creator_wallet: string
          end_time: string
          hard_cap: number
          id: string
          is_featured: boolean
          is_verified: boolean
          listing_price: number
          mode: string
          participants_count: number
          progress_percent: number
          raised_amount: number
          reputation_score: number
          soft_cap: number
          start_time: string
          status: string
          token_description: string
          token_logo_url: string
          token_name: string
          token_price: number
          token_symbol: string
          vesting_enabled: boolean
          whitelist_enabled: boolean
        }[]
      }
      get_lp_raffle_summary: { Args: { p_raffle_id: string }; Returns: Json }
      get_marketplace_items_with_nft_details: {
        Args: never
        Returns: {
          auction_end_time: string
          contract_address: string
          created_at: string
          creator_wallet: string
          currency: string
          expires_at: string
          highest_bid: number
          listing_type: string
          marketplace_item_id: string
          nft_attributes: Json
          nft_description: string
          nft_id: string
          nft_image_url: string
          nft_name: string
          owner_wallet: string
          price: number
          seller_wallet: string
          token_id: number
        }[]
      }
      get_nft_stats: {
        Args: { p_collection_address: string; p_token_id: number }
        Returns: {
          likes_count: number
          views_count: number
        }[]
      }
      get_phase_allowlist_count: {
        Args: { contract_addr: string; phase: number }
        Returns: number
      }
      get_priority_sorted_collections: {
        Args: { limit_count?: number; offset_count?: number }
        Returns: {
          collection_page_priority: number
          contract_address: string
          contract_id: string
          contract_name: string
          creator_username: string
          creator_wallet: string
          deployed_at: string
          is_featured: boolean
          is_public: boolean
          total_supply: number
        }[]
      }
      get_priority_sorted_creators: {
        Args: { limit_count?: number; offset_count?: number }
        Returns: {
          avatar_url: string
          banner_url: string
          bio: string
          collections_deployed: number
          created_at: string
          creator_profile_priority: number
          discord_username: string
          display_name: string
          galxe_passport_verified: boolean
          id: string
          twitter_url: string
          wallet_address: string
          website_url: string
        }[]
      }
      get_public_live_contracts: {
        Args: never
        Returns: {
          base_uri: string
          chain_id: number
          contract_address: string
          contract_id: string
          contract_name: string
          contract_symbol: string
          creator_avatar: string
          creator_name: string
          creator_wallet: string
          deployed_at: string
          display_image: string
          display_priority: number
          factory_version: string
          is_featured: boolean
          is_verified: boolean
          is_verified_creator: boolean
          max_supply: number
          mint_end_date: string
          mint_price: number
          mint_start_date: string
          total_minted: number
        }[]
      }
      get_raffle_participants: { Args: { p_raffle_id: string }; Returns: Json }
      get_raffle_stats: { Args: { p_raffle_id: string }; Returns: Json }
      get_reward_sections_with_cards: { Args: never; Returns: Json }
      get_safe_user_profile: {
        Args: { target_user_id: string; viewer_wallet?: string }
        Returns: Json
      }
      get_safe_user_profile_by_wallet: {
        Args: { target_wallet: string; viewer_wallet?: string }
        Returns: Json
      }
      get_sorted_marketplace_collections: {
        Args: {
          filter_category?: string
          filter_verified?: boolean
          limit_count?: number
          offset_count?: number
          sort_direction?: string
          sort_field?: string
        }
        Returns: {
          avg_price: number
          category: string
          collection_address: string
          collection_image: string
          collection_name: string
          collection_page_priority: number
          collection_symbol: string
          collection_type: string
          floor_price: number
          highest_sale: number
          is_active: boolean
          is_featured: boolean
          is_verified: boolean
          last_synced_at: string
          listed_count: number
          sales_1h: number
          sales_24h: number
          sales_7d: number
          total_holders: number
          total_sales: number
          total_supply: number
          total_volume: number
          unique_holders: number
          volume_1h: number
          volume_24h: number
          volume_7d: number
          volume_change_24h: number
          volume_change_7d: number
        }[]
      }
      get_ticket_messages: {
        Args: { p_requester_wallet: string; p_ticket_id: string }
        Returns: {
          created_at: string
          is_admin: boolean
          message: string
          message_id: string
          sender_display: string
        }[]
      }
      get_top_nfts_by_metric: {
        Args: { limit_count?: number; metric_type: string }
        Returns: {
          creator_avatar_url: string
          creator_display_name: string
          creator_wallet: string
          is_listed: boolean
          metric_value: number
          nft_attributes: Json
          nft_description: string
          nft_id: string
          nft_image_url: string
          nft_name: string
          price: number
        }[]
      }
      get_total_platform_fees: {
        Args: { end_date?: string; start_date?: string }
        Returns: {
          total_fees: number
          total_from_deploys: number
          total_from_mints: number
          total_from_sales: number
          transaction_count: number
        }[]
      }
      get_unread_admin_messages_count: {
        Args: { p_wallet: string }
        Returns: number
      }
      get_user_active_ticket: {
        Args: { p_user_wallet: string }
        Returns: {
          category: string
          created_at: string
          last_message_at: string
          priority: string
          status: string
          subject: string
          ticket_id: string
          unread_admin_messages: number
        }[]
      }
      get_user_activities_with_privacy: {
        Args: { target_wallet: string; viewer_wallet?: string }
        Returns: {
          activity_type: string
          created_at: string
          currency: string
          id: string
          nft_name: string
          price: number
        }[]
      }
      get_user_commission_summary: {
        Args: { p_user_wallet: string }
        Returns: {
          engagement_rewards: number
          lifetime_total: number
          sales_commission: number
          staking_rewards: number
          total_pending: number
        }[]
      }
      get_user_contracts_with_stats: {
        Args: { user_wallet: string }
        Returns: {
          banner_image: string
          base_uri: string
          category: string
          chain_id: number
          contract_address: string
          contract_name: string
          contract_symbol: string
          created_at: string
          deployed_at: string
          deployment_tx_hash: string
          display_image: string
          factory_version: string
          floor_price: number
          id: string
          is_featured: boolean
          is_public: boolean
          is_verified: boolean
          listed_count: number
          lp_cost: number
          lp_minting_enabled: boolean
          max_supply: number
          mint_end_date: string
          mint_price: number
          mint_start_date: string
          royalty_fee: number
          total_minted: number
          total_volume: number
          updated_at: string
          user_id: string
        }[]
      }
      get_user_first_collection_mint_percentage: {
        Args: { p_user_id: string }
        Returns: number
      }
      get_user_followers: {
        Args: { user_wallet: string }
        Returns: {
          avatar_url: string
          created_at: string
          display_name: string
          follower_id: string
          is_verified_creator: boolean
        }[]
      }
      get_user_following: {
        Args: { user_wallet: string }
        Returns: {
          avatar_url: string
          created_at: string
          display_name: string
          following_id: string
          is_verified_creator: boolean
        }[]
      }
      get_user_id_from_wallet: {
        Args: { wallet_addr: string }
        Returns: string
      }
      get_user_marketplace_stats: {
        Args: { user_wallet: string }
        Returns: {
          active_bids: number
          items_listed: number
          items_sold: number
          total_sales_value: number
          won_auctions: number
        }[]
      }
      get_user_nfts_with_privacy: {
        Args: { target_wallet: string; viewer_wallet?: string }
        Returns: {
          created_at: string
          description: string
          id: string
          image_url: string
          is_listed: boolean
          name: string
          price: number
        }[]
      }
      get_user_profile_with_privacy: {
        Args: { target_wallet: string; viewer_wallet?: string }
        Returns: Json
      }
      get_user_stats: {
        Args: { user_wallet: string }
        Returns: {
          average_sale_price: number
          collections_deployed: number
          galxe_passport_verified: boolean
          is_verified_creator: boolean
          profile_completed: boolean
          total_purchase_volume: number
          total_purchases_count: number
          total_sales_count: number
          total_sales_volume: number
          total_volume: number
        }[]
      }
      get_user_tracking_analytics: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_sort_by?: string
          p_sort_order?: string
        }
        Returns: {
          collections_auctioned: number
          collections_bought_from: number
          collections_listed_from: number
          collections_minted_from: number
          collections_sold_from: number
          deployed_collection_names: string[]
          display_name: string
          last_activity_time: string
          last_auction_start_time: string
          last_auction_won_time: string
          last_deploy_time: string
          last_list_time: string
          last_mint_time: string
          last_purchase_time: string
          last_sale_time: string
          total_auction_spent: number
          total_auctions_started: number
          total_auctions_won: number
          total_collections_deployed: number
          total_earned: number
          total_listings: number
          total_mints: number
          total_purchases: number
          total_sales: number
          total_spent: number
          user_id: string
          user_joined_at: string
          wallet_address: string
        }[]
      }
      get_verified_creators: {
        Args: never
        Returns: {
          avatar_url: string
          banner_url: string
          bio: string
          created_at: string
          creator_profile_priority: number
          display_name: string
          id: string
          is_verified_creator: boolean
          wallet_address: string
        }[]
      }
      get_wallet_eligible_phases: {
        Args: { contract_addr: string; wallet_addr: string }
        Returns: {
          is_active: boolean
          is_allowlisted: boolean
          phase_id: number
          phase_name: string
          price: number
          requires_allowlist: boolean
        }[]
      }
      increment_launchpad_stats: {
        Args: { p_amount: number; p_project_id: string }
        Returns: undefined
      }
      increment_nfts_bought: {
        Args: { wallet_addr: string }
        Returns: undefined
      }
      increment_nfts_sold: { Args: { wallet_addr: string }; Returns: undefined }
      increment_raffle_entries: {
        Args: { entry_count: number; raffle_id: string }
        Returns: undefined
      }
      increment_user_collections: {
        Args: { user_wallet: string }
        Returns: undefined
      }
      increment_user_nft_transactions: {
        Args: { transaction_type: string; user_wallet: string }
        Returns: undefined
      }
      increment_wallet_mint_count: {
        Args: {
          p_amount?: number
          p_collection_address: string
          p_wallet_address: string
        }
        Returns: number
      }
      is_phase_allowlisted: {
        Args: { contract_addr: string; phase: number; wallet_addr: string }
        Returns: boolean
      }
      is_platform_admin: { Args: { check_wallet: string }; Returns: boolean }
      is_wallet_whitelisted: {
        Args: { contract_addr: string; wallet_addr: string }
        Returns: boolean
      }
      log_user_activity: {
        Args: {
          p_activity_type: string
          p_collection_address?: string
          p_from_address?: string
          p_nft_image_url?: string
          p_nft_name?: string
          p_price?: number
          p_to_address?: string
          p_token_id?: string
          p_transaction_hash?: string
          p_user_wallet: string
        }
        Returns: string
      }
      mark_admin_message_read: {
        Args: { p_message_id: string; p_wallet: string }
        Returns: boolean
      }
      mark_all_admin_messages_read: {
        Args: { p_wallet: string }
        Returns: number
      }
      merge_duplicate_users: {
        Args: never
        Returns: {
          kept_user_id: string
          kept_wallet_address: string
          merge_details: string
          removed_user_ids: string[]
        }[]
      }
      open_mystery_box:
        | { Args: { p_purchase_id: string }; Returns: Json }
        | {
            Args: { p_purchase_id: string; p_wallet_address: string }
            Returns: Json
          }
      open_mystery_box_v2: {
        Args: { p_purchase_id: string; p_wallet_address: string }
        Returns: Json
      }
      pick_raffle_winner: {
        Args: {
          p_block_hash?: string
          p_block_number?: number
          p_raffle_id: string
        }
        Returns: Json
      }
      process_reward_claim: {
        Args: {
          p_card_id: string
          p_discord_id?: string
          p_wallet_address: string
        }
        Returns: Json
      }
      purchase_mystery_box:
        | {
            Args: {
              p_box_id: string
              p_lp_cost: number
              p_wallet_address: string
            }
            Returns: Json
          }
        | {
            Args: { p_box_id: string; p_wallet_address: string }
            Returns: Json
          }
      recalculate_all_user_stats: {
        Args: never
        Returns: {
          calculated_deploys: number
          calculated_purchases: number
          calculated_sales: number
          updated: boolean
          wallet_address: string
        }[]
      }
      recalculate_user_stats: {
        Args: { user_wallet: string }
        Returns: {
          collections_deployed: number
          nfts_bought: number
          nfts_sold: number
        }[]
      }
      refresh_all_box_rewards: { Args: never; Returns: Json }
      refresh_user_badge: {
        Args: { wallet_address: string }
        Returns: undefined
      }
      refresh_user_stats: { Args: { user_wallet: string }; Returns: Json }
      refresh_user_tracking_analytics: { Args: never; Returns: undefined }
      search_users_by_wallet: {
        Args: { p_limit?: number; p_search: string }
        Returns: {
          avatar_url: string
          display_name: string
          lp_balance: number
          wallet_address: string
        }[]
      }
      send_admin_message: {
        Args: {
          p_category?: string
          p_from_admin: string
          p_message: string
          p_metadata?: Json
          p_priority?: string
          p_subject: string
          p_to_wallet: string
        }
        Returns: string
      }
      snapshot_floor_prices: { Args: never; Returns: undefined }
      sync_collection_hidden_status: {
        Args: { p_collection_address: string; p_is_hidden: boolean }
        Returns: undefined
      }
      sync_collection_total_minted: { Args: never; Returns: undefined }
      sync_collection_verification_status: {
        Args: { p_collection_address: string; p_is_verified: boolean }
        Returns: undefined
      }
      sync_user_raffle_tickets: {
        Args: {
          p_raffle_id: string
          p_ticket_count: number
          p_wallet_address: string
        }
        Returns: Json
      }
      sync_user_stats_with_activities: {
        Args: never
        Returns: {
          changed: boolean
          new_collections_deployed: number
          new_nfts_bought: number
          new_nfts_sold: number
          old_collections_deployed: number
          old_nfts_bought: number
          old_nfts_sold: number
          wallet_address: string
        }[]
      }
      trigger_nft_mint_indexer: { Args: never; Returns: Json }
      update_nft_commission: {
        Args: {
          p_collection_address: string
          p_owner_wallet: string
          p_token_id: number
        }
        Returns: undefined
      }
      update_user_stats_cache: {
        Args: { user_wallet_address: string }
        Returns: undefined
      }
      users_are_connected: {
        Args: { user1_wallet: string; user2_wallet: string }
        Returns: boolean
      }
      verify_collection_ownership: {
        Args: { p_collection_address: string; p_wallet_address: string }
        Returns: boolean
      }
    }
    Enums: {
      support_priority: "low" | "normal" | "high" | "urgent"
      support_ticket_status: "open" | "in_progress" | "resolved" | "closed"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      support_priority: ["low", "normal", "high", "urgent"],
      support_ticket_status: ["open", "in_progress", "resolved", "closed"],
    },
  },
} as const
