import { CreateListModal } from "@/components/modal/createOrCopyModal";
import { BottomDock } from "@/components/modal/bottomDock";
import { colors } from "@/theme";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

// Aba "Nova Cestinha": só direciona (do zero ou copiar), sem criar nada aqui.
export default function NewListChooser() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setVisible(true);
      return () => setVisible(false);
    }, []),
  );

  const leave = () => {
    setVisible(false);
    router.navigate("/tabs/home");
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <CreateListModal
        visible={visible}
        onClose={leave}
        onCreateBlank={() => {
          setVisible(false);
          router.push("/createList");
        }}
        onCopied={(list) => {
          setVisible(false);
          router.push({
            pathname: "/planning",
            params: { listId: String(list.id) },
          });
        }}
      />
      <BottomDock active="/tabs/newList" />
    </View>
  );
}
