import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useContext, useState, type PropsWithChildren } from 'react';
import { upgradeData } from '../pao/training';
import { type PaoData } from '../pao/types';

type PaoStore = {
  data: PaoData;
  change: (modify: (current: PaoData) => PaoData) => void;
  restore: (next: PaoData, installation: number) => void;
};

const Context = createContext<PaoStore | null>(null);

export function PaoProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const read = () => {
    const row = db.getFirstSync<{ payload: string }>('SELECT payload FROM pao_state WHERE id = 1');
    if (!row) throw new Error('Données PAO introuvables.');
    return upgradeData(JSON.parse(row.payload) as PaoData);
  };
  const [data, setData] = useState(read);
  const write = (modify: (current: PaoData) => PaoData, installation?: number) => {
    let next: PaoData | undefined;
    db.withTransactionSync(() => {
      next = modify(read());
      db.runSync('UPDATE pao_state SET payload = ? WHERE id = 1', JSON.stringify(next));
      if (installation !== undefined) db.runSync('UPDATE installation_check SET value = ? WHERE id = 1', installation);
    });
    if (next) setData(next);
  };
  return <Context.Provider value={{ data, change: write, restore: (next, count) => write(() => next, count) }}>
    {children}
  </Context.Provider>;
}

export function usePao() {
  const store = useContext(Context);
  if (!store) throw new Error('Stockage PAO indisponible.');
  return store;
}
