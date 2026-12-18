import styles from '../styles/TeamHeader.module.scss';

const TeamHeader = ({ name, scoreboard, mainColor, secondColor, textColor }) => {
    const effectiveTextColor = textColor || secondColor;

    return (
      <header
        className={styles.teamHeader}
        style={{ backgroundColor: mainColor, color: effectiveTextColor }}
      >
        <h1 className={styles.teamName}>{name}</h1>
        {scoreboard ? (
          <div className={styles.scoreboardTag}>{scoreboard}</div>
        ) : null}
      </header>
    );
  };

  export default TeamHeader;
