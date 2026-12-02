
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "ai_calls": {
                  Row: {
                    "created_at": string,"fallback_used": boolean,"id": number,"input_hash": string,"kind": string,"latency_ms": number,"model": string,"ok": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fallback_used": boolean,"id"?: never,"input_hash": string,"kind": string,"latency_ms": number,"model": string,"ok": boolean
                  }
                  Update: {
                    "created_at"?: string,"fallback_used"?: boolean,"id"?: never,"input_hash"?: string,"kind"?: string,"latency_ms"?: number,"model"?: string,"ok"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"ai_summaries": {
                  Row: {
                    "cluster_id": string,"created_at": string,"id": number,"input_hash": string,"model": string,"next_step": string,"observed": string,"state": string,"why_it_matches": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cluster_id": string,"created_at"?: string,"id"?: never,"input_hash": string,"model": string,"next_step": string,"observed": string,"state"?: string,"why_it_matches": string
                  }
                  Update: {
                    "cluster_id"?: string,"created_at"?: string,"id"?: never,"input_hash"?: string,"model"?: string,"next_step"?: string,"observed"?: string,"state"?: string,"why_it_matches"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_summaries_cluster_id_fkey"
      columns: ["cluster_id"]
isOneToOne: false
      referencedRelation: "clusters"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"created_at": string,"id": number,"object": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"id"?: never,"object": string,"user_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"id"?: never,"object"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"branches": {
                  Row: {
                    "city": string,"id": string,"lat": number,"lng": number,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city": string,"id": string,"lat": number,"lng": number,"name": string
                  }
                  Update: {
                    "city"?: string,"id"?: string,"lat"?: number,"lng"?: number,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"case_reviews": {
                  Row: {
                    "cluster_id": string,"created_at": string,"fraud_type": string | null,"id": number,"investigator_id": string,"note": string | null,"peso_loss": number | null,"status": Database["public"]['Enums']["case_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "cluster_id": string,"created_at"?: string,"fraud_type"?: string | null,"id"?: never,"investigator_id": string,"note"?: string | null,"peso_loss"?: number | null,"status": Database["public"]['Enums']["case_status"]
                  }
                  Update: {
                    "cluster_id"?: string,"created_at"?: string,"fraud_type"?: string | null,"id"?: never,"investigator_id"?: string,"note"?: string | null,"peso_loss"?: number | null,"status"?: Database["public"]['Enums']["case_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "case_reviews_cluster_id_fkey"
      columns: ["cluster_id"]
isOneToOne: false
      referencedRelation: "clusters"
      referencedColumns: ["id"]
    }
                  ]
                },"clusters": {
                  Row: {
                    "base_score": number,"boost": number,"escalated": boolean,"flag_expires_at": string | null,"fraud_type": string | null,"human_flagged": boolean,"id": string,"peso_loss": number | null,"receiver_tokens": (string)[],"score": number,"stats": NonNullable<Json>,"status": Database["public"]['Enums']["case_status"] | null,"tier": Database["public"]['Enums']["tier"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_score"?: number,"boost"?: number,"escalated"?: boolean,"flag_expires_at"?: string | null,"fraud_type"?: string | null,"human_flagged"?: boolean,"id": string,"peso_loss"?: number | null,"receiver_tokens": (string)[],"score"?: number,"stats"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["case_status"] | null,"tier"?: Database["public"]['Enums']["tier"],"updated_at"?: string
                  }
                  Update: {
                    "base_score"?: number,"boost"?: number,"escalated"?: boolean,"flag_expires_at"?: string | null,"fraud_type"?: string | null,"human_flagged"?: boolean,"id"?: string,"peso_loss"?: number | null,"receiver_tokens"?: (string)[],"score"?: number,"stats"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["case_status"] | null,"tier"?: Database["public"]['Enums']["tier"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"config": {
                  Row: {
                    "key": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"counter_actions": {
                  Row: {
                    "action": Database["public"]['Enums']["teller_action"],"branch_id": string | null,"cluster_id": string | null,"created_at": string,"id": number,"note": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": Database["public"]['Enums']["teller_action"],"branch_id"?: string | null,"cluster_id"?: string | null,"created_at"?: string,"id"?: never,"note"?: string | null,"user_id": string
                  }
                  Update: {
                    "action"?: Database["public"]['Enums']["teller_action"],"branch_id"?: string | null,"cluster_id"?: string | null,"created_at"?: string,"id"?: never,"note"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "counter_actions_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "counter_actions_cluster_id_fkey"
      columns: ["cluster_id"]
isOneToOne: false
      referencedRelation: "clusters"
      referencedColumns: ["id"]
    }
                  ]
                },"ground_truth": {
                  Row: {
                    "label": string,"transaction_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "label": string,"transaction_id": string
                  }
                  Update: {
                    "label"?: string,"transaction_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ground_truth_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: true
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "branch_id": string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "branch_id"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    }
                  ]
                },"rule_hits": {
                  Row: {
                    "cluster_id": string,"id": number,"points": number,"reason": string,"rule": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cluster_id": string,"id"?: never,"points": number,"reason": string,"rule": string
                  }
                  Update: {
                    "cluster_id"?: string,"id"?: never,"points"?: number,"reason"?: string,"rule"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rule_hits_cluster_id_fkey"
      columns: ["cluster_id"]
isOneToOne: false
      referencedRelation: "clusters"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "amount": number,"claim_branch_id": string,"id": string,"minutes_to_claim": number,"origin": string | null,"receiver_token": string,"sender_token": string,"ts": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"claim_branch_id": string,"id": string,"minutes_to_claim": number,"origin"?: string | null,"receiver_token": string,"sender_token": string,"ts": string
                  }
                  Update: {
                    "amount"?: number,"claim_branch_id"?: string,"id"?: string,"minutes_to_claim"?: number,"origin"?: string | null,"receiver_token"?: string,"sender_token"?: string,"ts"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_claim_branch_id_fkey"
      columns: ["claim_branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "apply_detection":
{ Args: { "results": Json,"run_by"?: string }; Returns: number
                           },
"counter_action":
{ Args: { "act": Database["public"]['Enums']["teller_action"],"note"?: string,"raw_id": string }; Returns: Json
                           },
"counter_check":
{ Args: { "raw_id": string }; Returns: Json
                           },
"has_role":
{ Args: { "roles": (Database["public"]['Enums']["app_role"])[] }; Returns: boolean
                           },
"normalize_id":
{ Args: { "raw": string }; Returns: string
                           },
"record_decision":
{ Args: { "p_cluster_id": string,"p_fraud_type": string,"p_note"?: string,"p_peso_loss": number,"p_status": Database["public"]['Enums']["case_status"] }; Returns: undefined
                           },
"set_token_key":
{ Args: { "new_key": string }; Returns: undefined
                           },
"tier_for":
{ Args: { "score": number }; Returns: Database["public"]['Enums']["tier"]
                           }
          }
          Enums: {
            "app_role": "teller"|"investigator"|"hq"|"admin","case_status": "Confirmed"|"Cleared"|"Monitor","teller_action": "Cleared"|"Escalate"|"Hold","tier": "Low"|"Watch"|"Review"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "app_role": ["teller", "investigator", "hq", "admin"],"case_status": ["Confirmed", "Cleared", "Monitor"],"teller_action": ["Cleared", "Escalate", "Hold"],"tier": ["Low", "Watch", "Review"]
          }
        }
} as const
