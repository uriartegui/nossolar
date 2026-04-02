import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../contexts/AuthContext";

export default function FamilyScreen({ navigation }: any) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [family, setFamily] = useState<any>(null);
  const [familyName, setFamilyName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    loadFamily();
  }, []);

  async function loadFamily() {
    if (!user) return;
    const userDoc = await getDoc(doc(db, "users", user.uid));
    const userData = userDoc.data();
    if (userData?.familyId) {
      const familyDoc = await getDoc(doc(db, "families", userData.familyId));
      setFamily({ id: familyDoc.id, ...familyDoc.data() });
    }
    setLoading(false);
  }

  async function handleCreateFamily() {
    if (!familyName.trim()) {
      Alert.alert("Erro", "Digite o nome da família.");
      return;
    }
    setCreating(true);
    try {
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();
      const familyRef = doc(collection(db, "families"));
      await setDoc(familyRef, {
        name: familyName.trim(),
        code,
        adminId: user?.uid,
        members: [user?.uid],
        createdAt: new Date(),
      });
      await updateDoc(doc(db, "users", user!.uid), {
        familyId: familyRef.id,
      });
      setFamily({ id: familyRef.id, name: familyName, code });
    } catch {
      Alert.alert("Erro", "Não foi possível criar a família.");
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinFamily() {
    if (!inviteCode.trim()) {
      Alert.alert("Erro", "Digite o código de convite.");
      return;
    }
    setJoining(true);
    try {
      const q = query(
        collection(db, "families"),
        where("code", "==", inviteCode.trim().toUpperCase()),
      );
      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        Alert.alert("Erro", "Código inválido.");
        return;
      }
      const familyDoc = snapshot.docs[0];
      const members = familyDoc.data().members || [];
      if (!members.includes(user?.uid)) {
        await updateDoc(doc(db, "families", familyDoc.id), {
          members: [...members, user?.uid],
        });
      }
      await updateDoc(doc(db, "users", user!.uid), {
        familyId: familyDoc.id,
      });
      setFamily({ id: familyDoc.id, ...familyDoc.data() });
    } catch {
      Alert.alert("Erro", "Não foi possível entrar na família.");
    } finally {
      setJoining(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  if (family) {
    return (
      <View style={styles.container}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.back}
        >
          <Text style={styles.backText}>← Voltar</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{family.name}</Text>
        <Text style={styles.subtitle}>Código de convite:</Text>
        <View style={styles.codeBox}>
          <Text style={styles.code}>{family.code}</Text>
        </View>
        <Text style={styles.hint}>Compartilhe esse código com sua família</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
        <Text style={styles.backText}>← Voltar</Text>
      </TouchableOpacity>
      <Text style={styles.title}>Minha Família</Text>

      <Text style={styles.section}>Criar nova família</Text>
      <TextInput
        style={styles.input}
        placeholder="Nome da família"
        placeholderTextColor="#999"
        value={familyName}
        onChangeText={setFamilyName}
      />
      <TouchableOpacity
        style={styles.button}
        onPress={handleCreateFamily}
        disabled={creating}
      >
        <Text style={styles.buttonText}>
          {creating ? "Criando..." : "Criar família"}
        </Text>
      </TouchableOpacity>

      <Text style={styles.or}>— ou —</Text>

      <Text style={styles.section}>Entrar com código</Text>
      <TextInput
        style={styles.input}
        placeholder="Código de convite"
        placeholderTextColor="#999"
        value={inviteCode}
        onChangeText={setInviteCode}
        autoCapitalize="characters"
      />
      <TouchableOpacity
        style={[styles.button, styles.buttonSecondary]}
        onPress={handleJoinFamily}
        disabled={joining}
      >
        <Text style={styles.buttonText}>
          {joining ? "Entrando..." : "Entrar na família"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9f9f9",
    paddingHorizontal: 32,
    paddingTop: 60,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  back: {
    marginBottom: 24,
  },
  backText: {
    color: "#4CAF50",
    fontSize: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 32,
  },
  section: {
    fontSize: 16,
    fontWeight: "600",
    color: "#555",
    marginBottom: 12,
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    marginBottom: 12,
    color: "#333",
  },
  button: {
    backgroundColor: "#4CAF50",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    marginBottom: 16,
  },
  buttonSecondary: {
    backgroundColor: "#388E3C",
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  or: {
    textAlign: "center",
    color: "#999",
    marginVertical: 16,
  },
  subtitle: {
    fontSize: 16,
    color: "#555",
    marginBottom: 12,
  },
  codeBox: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    padding: 20,
    alignItems: "center",
    marginBottom: 12,
  },
  code: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#4CAF50",
    letterSpacing: 6,
  },
  hint: {
    color: "#999",
    textAlign: "center",
    fontSize: 13,
  },
});
