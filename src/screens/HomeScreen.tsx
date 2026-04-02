import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useFocusEffect } from "@react-navigation/native";
import { auth, db } from "../services/firebase";
import { useAuth } from "../contexts/AuthContext";

export default function HomeScreen({ navigation }: any) {
  const { user } = useAuth();
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      async function loadFamilyId() {
        if (!user) return;
        const userDoc = await getDoc(doc(db, "users", user.uid));
        setFamilyId(userDoc.data()?.familyId || null);
        setLoading(false);
      }
      loadFamilyId();
    }, [user]),
  );

  async function handleLogout() {
    await signOut(auth);
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.greeting}>
        Olá, {user?.displayName || "usuário"} 👋
      </Text>
      <Text style={styles.subtitle}>Bem-vindo ao NossoLar</Text>

      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate("Family")}
      >
        <Text style={styles.cardTitle}>👨‍👩‍👧 Minha Família</Text>
        <Text style={styles.cardDesc}>Crie ou entre em uma família</Text>
      </TouchableOpacity>

      {familyId && (
        <>
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate("ShoppingList", { familyId })}
          >
            <Text style={styles.cardTitle}>🛒 Lista de Compras</Text>
            <Text style={styles.cardDesc}>Gerencie as compras da família</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate("Fridge", { familyId })}
          >
            <Text style={styles.cardTitle}>🧊 Geladeira</Text>
            <Text style={styles.cardDesc}>Itens que tem em casa</Text>
          </TouchableOpacity>
        </>
      )}

      <TouchableOpacity style={styles.logout} onPress={handleLogout}>
        <Text style={styles.logoutText}>Sair</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9f9f9",
    paddingHorizontal: 32,
    paddingTop: 80,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  greeting: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#999",
    marginBottom: 40,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#eee",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 13,
    color: "#999",
  },
  logout: {
    marginTop: "auto",
    marginBottom: 40,
    alignItems: "center",
  },
  logoutText: {
    color: "#e53935",
    fontSize: 16,
  },
});
