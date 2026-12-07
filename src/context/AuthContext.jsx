import { createContext, useContext, useEffect, useState } from "react"
import { onOrganizerAuthChanged } from "../firebase"

const AuthContext = createContext(undefined)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined)

  useEffect(() => onOrganizerAuthChanged(setUser), [])

  return <AuthContext.Provider value={user}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
