-- Add DELETE policy for user_messages so admins can delete tickets
CREATE POLICY "Admins can delete messages"
ON public.user_messages
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM admin_wallets aw
    WHERE ((aw.privileges ->> 'platform_admin')::boolean = true)
  )
);