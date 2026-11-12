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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          actor: string
          created_at: string
          details: Json | null
          event: string
          id: string
          order_id: string | null
        }
        Insert: {
          actor?: string
          created_at?: string
          details?: Json | null
          event: string
          id?: string
          order_id?: string | null
        }
        Update: {
          actor?: string
          created_at?: string
          details?: Json | null
          event?: string
          id?: string
          order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "print_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          order_id: string
          provider: string
          provider_order_id: string | null
          provider_payment_id: string | null
          raw_payload: Json | null
          status: string
          verified_at: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          order_id: string
          provider?: string
          provider_order_id?: string | null
          provider_payment_id?: string | null
          raw_payload?: Json | null
          status?: string
          verified_at?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          order_id?: string
          provider?: string
          provider_order_id?: string | null
          provider_payment_id?: string | null
          raw_payload?: Json | null
          status?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "print_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_config: {
        Row: {
          color_mode: string
          duplex: string
          id: string
          is_active: boolean
          price_per_unit: number
          updated_at: string
        }
        Insert: {
          color_mode: string
          duplex: string
          id?: string
          is_active?: boolean
          price_per_unit: number
          updated_at?: string
        }
        Update: {
          color_mode?: string
          duplex?: string
          id?: string
          is_active?: boolean
          price_per_unit?: number
          updated_at?: string
        }
        Relationships: []
      }
      print_files: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          order_id: string | null
          original_name: string
          page_count: number
          size_bytes: number
          storage_path: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          order_id?: string | null
          original_name: string
          page_count: number
          size_bytes: number
          storage_path: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          order_id?: string | null
          original_name?: string
          page_count?: number
          size_bytes?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "print_files_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "print_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      print_orders: {
        Row: {
          access_token: string
          completed_at: string | null
          created_at: string
          currency: string
          failed_at: string | null
          failure_reason: string | null
          id: string
          order_number: string
          paid_at: string | null
          retry_count: number
          started_at: string | null
          status: string
          total_amount: number
          user_id: string | null
        }
        Insert: {
          access_token?: string
          completed_at?: string | null
          created_at?: string
          currency?: string
          failed_at?: string | null
          failure_reason?: string | null
          id?: string
          order_number: string
          paid_at?: string | null
          retry_count?: number
          started_at?: string | null
          status?: string
          total_amount?: number
          user_id?: string | null
        }
        Update: {
          access_token?: string
          completed_at?: string | null
          created_at?: string
          currency?: string
          failed_at?: string | null
          failure_reason?: string | null
          id?: string
          order_number?: string
          paid_at?: string | null
          retry_count?: number
          started_at?: string | null
          status?: string
          total_amount?: number
          user_id?: string | null
        }
        Relationships: []
      }
      print_queue: {
        Row: {
          attempts: number
          completed_at: string | null
          created_at: string
          id: string
          last_error: string | null
          order_id: string
          printer_id: string | null
          processing_started_at: string | null
          queue_number: number
          status: string
        }
        Insert: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          order_id: string
          printer_id?: string | null
          processing_started_at?: string | null
          queue_number: number
          status?: string
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          order_id?: string
          printer_id?: string | null
          processing_started_at?: string | null
          queue_number?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "print_queue_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "print_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "print_queue_printer_id_fkey"
            columns: ["printer_id"]
            isOneToOne: false
            referencedRelation: "printers"
            referencedColumns: ["id"]
          },
        ]
      }
      print_settings: {
        Row: {
          color_mode: string
          copies: number
          duplex: string
          order_id: string
          orientation: string
          page_count: number
          page_range: string
          printable_pages: number
        }
        Insert: {
          color_mode: string
          copies: number
          duplex: string
          order_id: string
          orientation: string
          page_count: number
          page_range?: string
          printable_pages: number
        }
        Update: {
          color_mode?: string
          copies?: number
          duplex?: string
          order_id?: string
          orientation?: string
          page_count?: number
          page_range?: string
          printable_pages?: number
        }
        Relationships: [
          {
            foreignKeyName: "print_settings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "print_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      printers: {
        Row: {
          capabilities: Json
          created_at: string
          id: string
          is_active: boolean
          last_error: string | null
          last_seen_at: string | null
          location: string | null
          mode: string
          name: string
          status: string
        }
        Insert: {
          capabilities?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          last_error?: string | null
          last_seen_at?: string | null
          location?: string | null
          mode?: string
          name: string
          status?: string
        }
        Update: {
          capabilities?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          last_error?: string | null
          last_seen_at?: string | null
          location?: string | null
          mode?: string
          name?: string
          status?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          phone: string | null
          student_id: string | null
          department: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          phone?: string | null
          student_id?: string | null
          department?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          phone?: string | null
          student_id?: string | null
          department?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      stationery_categories: {
        Row: {
          id: string
          name: string
          slug: string
          description: string | null
          icon: string | null
          display_order: number
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          description?: string | null
          icon?: string | null
          display_order?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          description?: string | null
          icon?: string | null
          display_order?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      stationery_products: {
        Row: {
          id: string
          category_id: string | null
          name: string
          slug: string
          description: string | null
          sku: string | null
          base_price: number
          image_url: string | null
          stock_quantity: number
          low_stock_threshold: number
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          category_id?: string | null
          name: string
          slug: string
          description?: string | null
          sku?: string | null
          base_price: number
          image_url?: string | null
          stock_quantity?: number
          low_stock_threshold?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          category_id?: string | null
          name?: string
          slug?: string
          description?: string | null
          sku?: string | null
          base_price?: number
          image_url?: string | null
          stock_quantity?: number
          low_stock_threshold?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_variants: {
        Row: {
          id: string
          product_id: string
          title: string
          sku: string | null
          price: number
          stock_quantity: number
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          product_id: string
          title: string
          sku?: string | null
          price: number
          stock_quantity?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          title?: string
          sku?: string | null
          price?: number
          stock_quantity?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_transactions: {
        Row: {
          id: string
          product_id: string
          variant_id: string | null
          change_type: string
          quantity_change: number
          previous_stock: number
          new_stock: number
          reason: string | null
          actor_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          product_id: string
          variant_id?: string | null
          change_type: string
          quantity_change: number
          previous_stock: number
          new_stock: number
          reason?: string | null
          actor_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          variant_id?: string | null
          change_type?: string
          quantity_change?: number
          previous_stock?: number
          new_stock?: number
          reason?: string | null
          actor_id?: string | null
          created_at?: string
        }
        Relationships: []
      }
      stationery_orders: {
        Row: {
          id: string
          order_number: string
          user_id: string | null
          access_token: string
          customer_name: string
          customer_phone: string | null
          customer_email: string | null
          status: string
          subtotal: number
          tax_amount: number
          total_amount: number
          currency: string
          pickup_notes: string | null
          paid_at: string | null
          completed_at: string | null
          cancelled_at: string | null
          cancel_reason: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          order_number: string
          user_id?: string | null
          access_token?: string
          customer_name: string
          customer_phone?: string | null
          customer_email?: string | null
          status?: string
          subtotal?: number
          tax_amount?: number
          total_amount?: number
          currency?: string
          pickup_notes?: string | null
          paid_at?: string | null
          completed_at?: string | null
          cancelled_at?: string | null
          cancel_reason?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          order_number?: string
          user_id?: string | null
          access_token?: string
          customer_name?: string
          customer_phone?: string | null
          customer_email?: string | null
          status?: string
          subtotal?: number
          tax_amount?: number
          total_amount?: number
          currency?: string
          pickup_notes?: string | null
          paid_at?: string | null
          completed_at?: string | null
          cancelled_at?: string | null
          cancel_reason?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      stationery_order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string
          variant_id: string | null
          product_name: string
          variant_title: string | null
          unit_price: number
          quantity: number
          total_price: number
          created_at: string
        }
        Insert: {
          id?: string
          order_id: string
          product_id: string
          variant_id?: string | null
          product_name: string
          variant_title?: string | null
          unit_price: number
          quantity: number
          total_price: number
          created_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          product_id?: string
          variant_id?: string | null
          product_name?: string
          variant_title?: string | null
          unit_price?: number
          quantity?: number
          total_price?: number
          created_at?: string
        }
        Relationships: []
      }
      order_status_history: {
        Row: {
          id: string
          order_type: string
          order_id: string
          previous_status: string | null
          new_status: string
          actor: string
          actor_id: string | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          order_type: string
          order_id: string
          previous_status?: string | null
          new_status: string
          actor?: string
          actor_id?: string | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          order_type?: string
          order_id?: string
          previous_status?: string | null
          new_status?: string
          actor?: string
          actor_id?: string | null
          notes?: string | null
          created_at?: string
        }
        Relationships: []
      }
      payment_webhooks: {
        Row: {
          id: string
          provider: string
          event_id: string
          event_type: string
          payload: Json
          processed: boolean
          error: string | null
          created_at: string
          processed_at: string | null
        }
        Insert: {
          id?: string
          provider?: string
          event_id: string
          event_type: string
          payload: Json
          processed?: boolean
          error?: string | null
          created_at?: string
          processed_at?: string | null
        }
        Update: {
          id?: string
          provider?: string
          event_id?: string
          event_type?: string
          payload?: Json
          processed?: boolean
          error?: string | null
          created_at?: string
          processed_at?: string | null
        }
        Relationships: []
      }
      printer_heartbeats: {
        Row: {
          id: string
          printer_id: string
          status: string
          details: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          printer_id: string
          status: string
          details?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          printer_id?: string
          status?: string
          details?: Json | null
          created_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          user_id: string | null
          title: string
          message: string
          type: string
          link: string | null
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          title: string
          message: string
          type?: string
          link?: string | null
          is_read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          title?: string
          message?: string
          type?: string
          link?: string | null
          is_read?: boolean
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_next_job: {
        Args: { _printer_id: string }
        Returns: {
          color_mode: string
          copies: number
          duplex: string
          order_id: string
          order_number: string
          orientation: string
          page_range: string
          queue_id: string
          storage_path: string
        }[]
      }
      confirm_payment_and_enqueue: {
        Args: {
          _order_id: string
          _payload: Json
          _provider: string
          _provider_payment_id: string
        }
        Returns: {
          order_number: string
          queue_number: number
          status: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      next_order_number: { Args: never; Returns: string }
      queue_position: { Args: { _order_id: string }; Returns: number }
      report_job_status: {
        Args: { _error: string; _queue_id: string; _status: string }
        Returns: undefined
      }
      create_stationery_order: {
        Args: {
          _user_id: string | null
          _customer_name: string
          _customer_phone: string
          _customer_email: string
          _items: Json
          _pickup_notes: string
        }
        Returns: {
          order_id: string
          order_number: string
          access_token: string
          total_amount: number
          currency: string
        }[]
      }
      confirm_stationery_payment: {
        Args: {
          _order_id: string
          _provider: string
          _provider_payment_id: string
          _payload: Json
        }
        Returns: {
          order_number: string
          status: string
        }[]
      }
      confirm_counter_payment: {
        Args: {
          _order_type: string
          _order_id: string
          _staff_id: string
          _notes: string
        }
        Returns: {
          order_number: string
          new_status: string
        }[]
      }
      next_stationery_order_number: { Args: never; Returns: string }
    }
    Enums: {
      app_role: "admin" | "operator" | "student"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "operator", "student"],
    },
  },
} as const
