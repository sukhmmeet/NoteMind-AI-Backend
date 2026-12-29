export type Field = 'username' | 'password' | 'confirmation'
export type AuthValues = Record<Field,string>

export function validateForm(values:AuthValues, signup:boolean) {
  const errors:Partial<Record<Field,string>>={}
  if(!values.username.trim()) errors.username='Enter your username.'
  if(!values.password.trim()) errors.password='Enter a password.'
  if(signup){
    if(!values.confirmation) errors.confirmation='Confirm your password.'
    else if(values.confirmation!==values.password) errors.confirmation='Passwords do not match.'
  }
  return errors
}
