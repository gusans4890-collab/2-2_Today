// expo-modules-core의 uuid.web 대신 쓴다. 노드에서 eval로 crypto를 부르던 길만 뺐고 브라우저에서 하는 일은 같다.
import v35 from '../../node_modules/expo-modules-core/src/uuid/lib/v35';
import sha1 from '../../node_modules/expo-modules-core/src/uuid/lib/sha1';
import { Uuidv5Namespace } from '../../node_modules/expo-modules-core/src/uuid/uuid.types';

export default { v4: () => crypto.randomUUID(), v5: v35('v5', 0x50, sha1), namespace: Uuidv5Namespace };
